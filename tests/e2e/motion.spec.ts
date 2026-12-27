import { test, expect } from '@playwright/test'
test('autoplay, pause, swipe, fallback and slow delivery', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/hero1.webp', async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 350))
    await r.continue()
  })
  await page.goto('/discover')
  const hero = page.locator('.hero')
  await expect(hero.locator('.label')).toContainText('Fashion')
  await hero.getByRole('button', { name: 'Pause', exact: true }).click()
  await expect(hero.getByLabel('Play')).toBeVisible()
  await page.waitForTimeout(6000)
  await expect(hero.locator('.label')).toContainText('Fashion')
  await hero.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 260, clientY: 170 }],
  })
  await hero.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 60, clientY: 170 }],
  })
  await expect(hero.locator('.label')).toContainText('Home')
  await page.route('**/0.webp', (r) => r.abort())
  await page.goto('/products/cloud-wireless-headphones')
  await expect(page.getByText(/Image unavailable/).first()).toBeVisible()
})
