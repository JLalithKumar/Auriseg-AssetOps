import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { Client } from 'pg'

test('employee can register, report a fault, edit profile and end the session', async ({ page }) => {
  const env = parseEnv(readFileSync('../.env', 'utf8'))
  const db = new Client({
    host: '127.0.0.1', port: Number(process.env.POSTGRES_PORT || env.POSTGRES_PORT || 5432),
    user: env.POSTGRES_USER, password: env.POSTGRES_PASSWORD, database: env.POSTGRES_DB,
  })
  const id = randomUUID()
  const email = id + '@example.test'
  const password = randomUUID()
  await db.connect()
  try {
    const category = await db.query('insert into categories(name) values ($1) returning id', [id])
    await db.query("insert into assets(name,serial_number,location,category_id) values ('QA notebook',$1,'Lab',$2)",
      [id, category.rows[0].id])
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/login$/)
    await page.getByRole('link', { name: 'Create an account' }).click()
    await page.getByLabel('Full name').fill('QA Employee')
    await page.getByLabel('Work email').fill(email)
    const secret = page.getByLabel('Password', { exact: true })
    await secret.fill('short')
    const create = page.getByRole('button', { name: 'Create account' })
    await create.click()
    await expect(page.getByRole('alert')).toContainText('12 characters')
    await secret.fill(password)
    await create.click()
    await expect(page.getByRole('heading', { name: 'My dashboard' })).toBeVisible()
    await page.getByRole('link', { name: 'Find an asset' }).click()
    await page.getByRole('searchbox').fill(id)
    await page.getByRole('searchbox').press('Enter')
    await page.getByLabel('Filter by category').selectOption({ label: id })
    await page.getByLabel('Filter by status').selectOption('ACTIVE')
    await page.getByRole('listitem').filter({ hasText: id }).getByRole('link').click()
    await expect(page.getByText('Lab', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Report issue' }).click()
    await page.getByLabel('Description').fill('   ')
    await page.getByRole('button', { name: 'Submit request' }).click()
    await expect(page.getByRole('alert')).toHaveCount(2)
    await expect(page.getByLabel('Title')).toBeFocused()
    await page.getByLabel('Title').fill('Display flickers')
    await page.getByLabel('Description').fill('Flickers on battery power')
    await page.getByRole('button', { name: 'Submit request' }).click()
    await expect(page.getByRole('heading', { name: 'Activity history' })).toBeVisible()
    await expect(page.locator('ol')).toContainText('open')
    await page.setViewportSize({ width: 360, height: 760 })
    await page.reload()
    await expect(page.getByText('Flickers on battery power')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.getByRole('link', { name: 'Profile' }).click()
    await page.getByLabel('Full name').fill('Updated employee')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText('Profile updated.')).toBeVisible()
    const secondTab = await page.context().newPage()
    await secondTab.goto('/profile')
    await expect(secondTab.getByLabel('Full name')).toHaveValue('Updated employee')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(secondTab).toHaveURL(/\/login$/)
    await expect(secondTab.getByLabel('Full name')).toHaveCount(0)
    await secondTab.close()
    await page.goto('/tickets')
    await expect(page).toHaveURL(/\/login$/)
    await page.getByLabel('Work email').fill(email)
    await secret.fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByRole('link', { name: 'My tickets' }).click()
    await page.getByLabel('Filter by priority').selectOption('HIGH')
    await expect(page.getByText('No matches.',{exact:false})).toBeVisible()
    await page.getByLabel('Filter by priority').selectOption('MEDIUM')
    await page.getByLabel('Filter by status').selectOption('OPEN')
    await page.getByRole('link', { name: /Display flickers/ }).click()
    await page.getByRole('link', { name: 'Tickets', exact:true }).click()
    await expect(page.getByLabel('Filter by priority')).toHaveValue('MEDIUM')
    await expect(page.getByLabel('Filter by status')).toHaveValue('OPEN')
    await page.getByRole('link', { name: 'Profile' }).click()
    await expect(page.getByLabel('Full name')).toHaveValue('Updated employee')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)
  } finally {
    try {
      const ownTickets = 'select id from tickets where user_id=(select id from users where email=$1)'
      await db.query('delete from ticket_history where ticket_id in (' + ownTickets + ')', [email])
      await db.query('delete from tickets where id in (' + ownTickets + ')', [email])
      await db.query('delete from users where email=$1', [email])
      await db.query('delete from assets where serial_number=$1', [id])
      await db.query('delete from categories where name=$1', [id])
    } finally {
      await db.end()
    }
  }
})
