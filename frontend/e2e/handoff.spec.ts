import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { Client } from 'pg'

const capture = async (page: Page, name: string) => {
  if (!process.env.ASSETOPS_SCREENSHOTS) return
  mkdirSync('../docs/screenshots', {recursive:true})
  await page.screenshot({path:'../docs/screenshots/'+name+'.png',fullPage:true})
}

test('admin inventory CRUD and employee to technician handoff', async ({ browser }) => {
  test.skip(!existsSync('../.env.demo'), 'Run the demo profile to provision sample accounts')
  test.setTimeout(115000)
  const password = readFileSync('../.env.demo','utf8').trim()
  const env = parseEnv(readFileSync('../.env','utf8'))
  const db = new Client({host:'127.0.0.1', port:Number(process.env.POSTGRES_PORT || env.POSTGRES_PORT || 5432),
    database:env.POSTGRES_DB,user:env.POSTGRES_USER,password:env.POSTGRES_PASSWORD})
  const key = randomUUID()
  const pages: Page[] = []
  async function login(alias: string, heading: string) {
    const page = await browser.newPage({baseURL:'http://127.0.0.1:' + Number(process.env.ASSETOPS_TEST_PORT || 5173),viewport:process.env.MOBILE_TEST ? {width:360,height:780} : {width:1430,height:990}})
    page.setDefaultTimeout(12000)
    pages.push(page)
    await page.goto('/login')
    await page.locator('#email').fill(alias+'@assetops.test')
    await page.locator('#password').fill(password)
    await page.getByRole('button',{name:'Sign in'}).click()
    await expect(page.getByRole('heading',{name:heading})).toBeVisible()
    await expect(page.getByText('Recent tickets')).toBeVisible()
    await expect(page.locator('.recent').first()).toBeVisible()
    return page
  }
  await db.connect()
  let ticketId: number | undefined
  try {
    const admin = await login('admin','Service overview')
    const totals = (await db.query(`
      select (select count(*) from assets) as assets,
             count(*) as tickets,
             count(*) filter (where status='OPEN') as open,
             count(*) filter (where status='IN_PROGRESS') as working,
             count(*) filter (where status='RESOLVED') as resolved
      from tickets
    `)).rows[0]
    await expect(admin.locator('.metric strong')).toHaveText([totals.assets, totals.open, totals.working, totals.resolved])
    await expect(admin.locator('.status-ring strong')).toHaveText(totals.tickets)
    await capture(admin,'admin-dashboard')
    await admin.setViewportSize({width:375,height:800})
    await capture(admin,'admin-mobile')
    expect(await admin.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    await admin.setViewportSize(process.env.MOBILE_TEST ? {width:360,height:780} : {width:1430,height:990})
    await admin.getByRole('link',{name:'Categories'}).click()
    await admin.getByText('Add category').click()
    await admin.getByLabel('Name',{exact:true}).fill(key)
    await admin.getByText('Save category').click()
    await admin.getByRole('listitem').filter({hasText:key}).getByText('Edit').click()
    await admin.getByLabel('Description').fill('Temporary equipment')
    await admin.getByText('Save category').click()
    await expect(admin.getByText('Temporary equipment')).toBeVisible()
    await admin.getByRole('navigation').getByText('Assets').click()
    await admin.getByText('Add asset').click()
    await admin.locator('#name').fill('Test workstation')
    await admin.getByLabel('Serial number').fill(key)
    await admin.getByLabel('Category',{exact:true}).selectOption({label:key})
    await admin.getByLabel('Location').fill('Office')
    await admin.getByText('Save asset').click()
    await admin.getByText('Edit asset').click()
    await admin.getByLabel('Location').fill('Test lab')
    await admin.getByText('Save asset').click()
    await expect(admin.getByText('Test lab')).toBeVisible()
    await admin.getByText('Edit asset').click()
    await admin.getByText('Delete asset').click()
    await admin.getByText('Confirm deletion').click()
    await expect(admin.getByText('Add asset')).toBeVisible()
    await admin.getByRole('navigation').getByText('Categories').click()
    await admin.getByRole('listitem').filter({hasText:key}).getByText('Edit').click()
    await admin.getByText('Delete category').click()
    await admin.getByText('Confirm deletion').click()
    await expect(admin.getByText('Add category')).toBeVisible()
    const employee = await login('employee','My dashboard')
    await capture(employee,'employee-dashboard')
    await employee.getByRole('link',{name:'Find an asset'}).click()
    await expect(employee.locator('main li').first()).toBeVisible()
    await capture(employee,'asset-inventory')
    await employee.getByRole('searchbox').fill('AO-1001')
    await employee.getByRole('searchbox').press('Enter')
    await employee.getByRole('link',{name:/AO-1001/}).click()
    await expect(employee.getByText('Report issue')).toBeVisible()
    await capture(employee,'asset-detail')
    await employee.getByText('Report issue').click()
    await employee.getByText('Submit request').click()
    await expect(employee.getByRole('alert')).toHaveCount(2)
    await capture(employee,'request-validation')
    await employee.getByLabel('Title').fill('Battery stops charging')
    await employee.getByLabel('Description').fill('Charging stops when the adapter is connected.')
    const created = employee.waitForResponse(r=>r.url().endsWith('/api/v1/tickets') && r.status()===201)
    await employee.getByText('Submit request').click()
    ticketId = (await (await created).json()).data.ticket.id
    const path = '/tickets/'+ticketId
    await admin.getByRole('navigation').getByText('All tickets').click()
    await expect(admin.locator('.result-summary')).toContainText((Number(totals.tickets) + 1) + ' tickets')
    const priority = admin.getByLabel('Filter by priority')
    await priority.focus()
    await admin.keyboard.press('Enter')
    await admin.keyboard.press('ArrowDown')
    await admin.keyboard.press('Enter')
    await expect(priority).toHaveValue('HIGH')
    await expect(admin.locator('.result-summary')).toContainText('found')
    await expect(admin.locator('.urgency').first()).toBeVisible()
    await expect(admin.locator('.urgency:not([data-level=HIGH])')).toHaveCount(0)
    await admin.getByRole('button', {name:'Refresh',exact:true}).click()
    await expect(priority).toHaveValue('HIGH')
    await admin.getByRole('button',{name:'Clear filters'}).click()
    await expect(priority).toHaveValue('')
    await admin.getByLabel('Filter by status').selectOption('OPEN')
    await admin.getByRole('searchbox').fill('Battery stops charging')
    await admin.getByRole('searchbox').press('Enter')
    await expect(admin).toHaveURL(url => url.searchParams.get('q') === 'Battery stops charging' && url.searchParams.get('status') === 'OPEN')
    await expect(admin.locator('main a.row').first()).toContainText('Battery stops charging')
    await expect(admin.locator('main a.row').filter({ hasNotText: 'Battery stops charging' })).toHaveCount(0)
    await capture(admin,'ticket-queue')
    await admin.locator('a[href="' + path + '"]').click()
    await admin.locator('#choice').selectOption(await admin.locator('#choice option').filter({hasText:'Meera Shah'}).getAttribute('value') ?? '')
    await capture(admin,'ticket-assignment')
    await admin.getByText('Assign ticket',{exact:true}).click()
    await expect(admin.getByText('Reassign ticket')).toBeVisible()
    await admin.locator('#choice').selectOption(await admin.locator('#choice option').filter({hasText:'Karthik Raj'}).getAttribute('value') ?? '')
    await admin.getByText('Reassign ticket').click()
    await expect(admin.getByText('Current technician · Karthik Raj')).toBeVisible()
    const tech = await login('tech','Technician dashboard')
    await capture(tech,'technician-dashboard')
    await tech.getByRole('link',{name:/Battery stops charging/}).first().click()
    await tech.getByText('Start work').click()
    await expect(tech.getByText('Mark resolved')).toBeVisible()
    await tech.getByLabel('Progress note').fill('Testing the charging adapter.')
    await tech.getByText('Add note').click()
    await expect(tech.locator('ol.timeline').getByText('Testing the charging adapter.')).toBeVisible()
    await tech.getByLabel('Progress note').fill('Replaced the adapter and verified charging.')
    await capture(tech,'technician-update')
    await tech.getByText('Mark resolved').click()
    await expect(tech.locator('header .badge')).toHaveText('resolved')
    await admin.reload()
    await admin.getByLabel('Closure note').fill('Employee confirmed normal charging.')
    await admin.getByText('Close ticket').click()
    await expect(admin.locator('header .badge')).toHaveText('closed')
    await employee.reload()
    await expect(employee.locator('header .badge')).toHaveText('closed')
    await expect(employee.locator('.progress li')).toHaveCount(5)
    await expect(employee.locator('.progress [aria-current="step"]')).toHaveText('closed')
    await expect(employee.locator('ol.timeline li')).toHaveCount(7)
    await expect(employee.locator('ol.timeline')).toContainText('Replaced the adapter and verified charging.')
    await expect(employee.locator('ol.timeline')).toContainText('Employee confirmed normal charging.')
    await capture(employee,'ticket-history')
    const rows = await db.query('select new_status from ticket_history where ticket_id=$1 order by id',[ticketId])
    expect(rows.rows.map(row=>row.new_status)).toEqual(['OPEN','ASSIGNED','ASSIGNED','IN_PROGRESS','IN_PROGRESS','RESOLVED','CLOSED'])
  } finally {
    try {
      await Promise.all(pages.map(p=>p.close()))
      if (ticketId) {
        await db.query('delete from ticket_history where ticket_id=$1',[ticketId])
        await db.query('delete from assignments where ticket_id=$1',[ticketId])
        await db.query('delete from tickets where id=$1',[ticketId])
      }
      await db.query('delete from assets where serial_number=$1',[key])
      await db.query('delete from categories where name=$1',[key])
    } finally { await db.end() }
  }
})
