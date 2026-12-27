import { test, expect } from '@playwright/test'
import 'dotenv/config'
test('direct admin command denied to visitors and buyers, admin audited', async ({ page }) => {
  expect(
    (
      await page.request.post('/api/do/admin', {
        headers: { origin: 'https://foreign.invalid' },
        data: { action: 'settings' },
      })
    ).status(),
  ).toBe(403)
  const attempt = () =>
    page.request.post('/api/do/admin', {
      headers: { origin: process.env.APP_URL! },
      data: { action: 'create-category', id: 'new', name: 'QA ' + Date.now() },
    })
  expect((await attempt()).status()).toBe(403)
  for (const role of ['buyer', 'admin']) {
    await page.goto('/login')
    await page.locator('[name=email]').fill(role + '@flipzon.test')
    await page.locator('[name=password]').fill('Flipzon!Demo42')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(role === 'buyer' ? /\/dashboard$/ : /admin/, { timeout: 30000 })
    expect((await attempt()).status()).toBe(role === 'buyer' ? 403 : 200)
    await page.context().clearCookies()
  }
})
