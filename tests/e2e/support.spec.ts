import { test, expect, type Page } from '@playwright/test'
import 'dotenv/config'
import { db } from '../../src/lib/db'
import { randomUUID } from 'node:crypto'

async function signIn(page: Page, role: string, destination: RegExp) {
  if (role !== 'buyer') {
    await page.context().clearCookies()
    await page.goto('/login')
  }
  await page.locator('[name=email]').fill(role + '@flipzon.test')
  await page.locator('[name=password]').fill('Flipzon!Demo42')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(destination, { timeout: 30000 })
}
const footer = (page: Page, name: string) =>
  page.getByRole('contentinfo').getByRole('link', { name, exact: true })
async function checkWidth(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => true))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
}
test('public pages use Flipzon branding throughout', async ({ page }) => {
  for (const route of [
    '/',
    '/sell',
    '/returns',
    '/help',
    '/login',
    '/cart',
    '/products/orbit-mini-earbuds',
  ]) {
    await page.goto(route)
    await expect(page.locator('footer')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(
      /\bdemo(?:nstrations?)?\b|sample activity|sample data|test marketplace/i,
    )
  }
  await page.goto('/returns')
  await expect(page.getByText('Return policy', { exact: true })).toBeVisible()
})
test('Terms and privacy share one footer and signup destination', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 })
  await page.goto('/signup')
  const name = 'Terms & Privacy'
  const links = page.getByRole('contentinfo').getByRole('link', { name: /terms|privacy/i })
  await expect(links).toHaveCount(1)
  await expect(links).toHaveAccessibleName(name)
  await expect(page.locator('main').getByRole('link', { name })).toHaveAttribute(
    'href',
    '/help#Terms',
  )
  await links.click()
  await expect(page).toHaveURL(/\/help#Terms$/)
  const section = page.getByRole('region', { name })
  await expect(section.getByRole('heading')).toBeInViewport()
  await expect(section).toContainText('Seller publication requires approval')
  await expect(section).toContainText('Flipzon stores the contact details')
  await checkWidth(page)
  await page.goto('/help#Privacy')
  await expect(section.getByRole('heading')).toBeInViewport()
  await footer(page, 'Newsletter').click()
  await expect(page.getByRole('button', { name: 'Subscribe' })).toBeInViewport()
})
test('Contact opens the creator card and saves a private request for an admin', async ({
  page,
}) => {
  await page.goto('/')
  await footer(page, 'Contact').click()
  await expect(page).toHaveURL(/\/contact$/)
  await expect(page.getByRole('heading', { name: 'Kajal Dwivedi' })).toBeVisible()
  const email = process.env.SUPPORT_EMAIL || 'flipzon@gmail.com'
  await expect(page.getByRole('link', { name: email })).toHaveAttribute('href', 'mailto:' + email)
  await page.setViewportSize({ width: 360, height: 820 })
  await checkWidth(page)
  const message = 'Please help with delivery ' + randomUUID()
  const headers = { origin: process.env.APP_URL! }
  expect(
    (await page.request.post('/api/do/contact', { headers, data: { message } })).status(),
  ).toBe(400)
  await page.getByLabel('Your name').fill('QA Visitor')
  await page.getByLabel('Reply email').fill('visitor@flipzon.test')
  await page.locator('select[name=topic]').selectOption('Order or delivery')
  await page.locator('textarea[name=message]').fill(message)
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.locator('main [role=status]')).toContainText('Flipzon support inbox')
  const ticket = await db.supportRequest.findFirstOrThrow({ where: { message } })
  await expect(page.locator('main [role=status]')).toContainText(ticket.id)
  await expect(page.locator('textarea[name=message]')).toHaveValue('')
  expect(
    (
      await page.request.post('/api/do/admin', {
        headers,
        data: { action: 'resolve-support', id: ticket.id },
      })
    ).status(),
  ).toBe(403)
  await signIn(page, 'admin', /\/admin$/)
  await page.getByRole('link', { name: 'Support', exact: true }).click()
  const card = page.getByRole('article').filter({ hasText: ticket.id })
  await expect(card).toContainText(message)
  await card.getByRole('button', { name: 'Mark resolved' }).click()
  await expect(card).toHaveCount(0)
  await page.getByRole('link', { name: 'Resolved requests' }).click()
  await expect(card).toContainText(message)
  expect(await db.audit.count({ where: { action: 'resolve-support', resource: ticket.id } })).toBe(
    1,
  )
})
test('Help and Returns guide a buyer through the shipment return and refund', async ({ page }) => {
  test.setTimeout(200000)
  await page.setViewportSize({ width: 360, height: 820 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await footer(page, 'Help').click()
  await expect(page).toHaveURL(/\/help$/)
  await page.getByText('How do I change or reset my password?').click()
  await expect(page.getByRole('link', { name: 'request a reset link' })).toHaveAttribute(
    'href',
    '/forgot-password',
  )
  await page.getByText('What is Flipzon’s return policy?').click()
  await expect(page.locator('#Returns details[open]')).toContainText('within 7 days')
  await checkWidth(page)
  await footer(page, 'Returns').click()
  await expect(page).toHaveURL(/\/returns$/)
  await expect(page.getByRole('heading', { name: /within 7 days/ })).toBeVisible()
  await page.getByText('Can I return just one item from an order?').click()
  await expect(page.getByText(/requesting a return covers all/)).toBeVisible()
  await checkWidth(page)
  await page.getByRole('link', { name: 'Return a purchase' }).click()
  await expect(page).toHaveURL(/login\?intent=returns/)
  await signIn(page, 'buyer', /\/returns\/purchases$/)
  const card = page.getByRole('article').filter({ hasText: 'Order sample0' })
  await expect(card).toContainText('Cloud Wireless Headphones')
  await card.getByText('Request return', { exact: true }).click()
  await expect(card).toContainText('IST')
  await checkWidth(page)
  const reason = 'Damaged headphones ' + randomUUID()
  await card.getByLabel('Reason for return').fill(reason)
  await card.getByRole('button', { name: 'Submit return request' }).click()
  await expect(card).toContainText('Refund status · requested')
  await page.reload()
  await expect(card).toContainText('return requested')
  await expect(card.locator('form')).toHaveCount(0)
  expect((await db.refund.findUniqueOrThrow({ where: { parcelId: 'sample0' } })).reason).toBe(
    reason,
  )
  await signIn(page, 'seller', /seller\/dashboard/)
  await page.goto('/returns/purchases')
  await expect(page.getByText('Buyer account required')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.goto('/seller/orders/sample0')
  await page.getByRole('button', { name: 'Mark returned' }).click()
  await expect(page.getByText('sample0 · returned')).toBeVisible()
  await signIn(page, 'admin', /\/admin$/)
  await page.goto('/admin/refunds')
  const refund = page.locator('.box').filter({ hasText: reason })
  await refund.getByRole('button', { name: 'Simulate refund' }).click()
  await expect(refund).toContainText('Refund simulated')
  await page.context().clearCookies()
  await page.goto('/returns/purchases')
  await signIn(page, 'buyer', /\/returns\/purchases$/)
  await expect(card).toContainText('Refund status · simulated')
})
