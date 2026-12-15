import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { Client } from 'pg'

test('administrator promotes an employee and the old session expires', async ({ page, browser }) => {
  const env = parseEnv(readFileSync('../.env', 'utf8'))
  const db = new Client({ host:'127.0.0.1', port:Number(process.env.POSTGRES_PORT || env.POSTGRES_PORT || 5432),
    database:env.POSTGRES_DB, user:env.POSTGRES_USER, password:env.POSTGRES_PASSWORD })
  const email = randomUUID()+'@example.test'
  const password = randomUUID()
  const other = await browser.newPage({viewport:page.viewportSize()})
  await db.connect()
  try {
    await page.goto('/login')
    await page.locator('#email').fill('admin@assetops.test')
    await page.locator('#password').fill(readFileSync('../.env.demo','utf8').trim())
    await page.getByRole('button',{name:'Sign in'}).click()
    await page.getByRole('link',{name:'Users'}).click()
    await expect(page.getByText('Protected').first()).toBeVisible()
    if (process.env.USERS_SCREENSHOT) await page.screenshot({path:process.env.USERS_SCREENSHOT,fullPage:true})
    await other.goto(new URL('/register', page.url()).href)
    await other.getByLabel('Full name').fill('Taylor Morgan')
    await other.getByLabel('Work email').fill(email)
    await other.getByLabel('Password',{exact:true}).fill(password)
    await other.getByRole('button',{name:'Create account'}).click()
    await expect(other.getByRole('heading',{name:'My dashboard'})).toBeVisible()
    await expect(other.getByRole('link',{name:'Users'})).toHaveCount(0)
    await page.getByLabel('Search users').fill(email)
    await page.getByLabel('Filter by role').selectOption('EMPLOYEE')
    const promote = page.getByRole('button',{name:'Promote to technician'})
    await promote.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await promote.click()
    await page.getByRole('button',{name:'Confirm change'}).click()
    await expect(page.getByText(/now has technician access/)).toBeVisible()
    await page.getByLabel('Filter by role').selectOption('TECHNICIAN')
    await expect(page.getByRole('button',{name:'Make employee'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
    await other.reload()
    await expect(other).toHaveURL(/\/login$/)
    await other.locator('#email').fill(email)
    await other.locator('#password').fill(password)
    await other.getByRole('button',{name:'Sign in'}).click()
    await expect(other.getByRole('heading',{name:'Technician dashboard'})).toBeVisible()
    await expect(other.getByRole('link',{name:'Users'})).toHaveCount(0)
    await page.getByRole('button',{name:'Make employee'}).click()
    await page.getByRole('button',{name:'Confirm change'}).click()
    await expect(page.getByText(/now has employee access/)).toBeVisible()
    await other.reload()
    await expect(other).toHaveURL(/\/login$/)
  } finally {
    await other.close()
    await db.query('delete from user_role_history where user_id=(select id from users where email=$1)',[email])
    await db.query('delete from users where email=$1',[email])
    await db.end()
  }
})
