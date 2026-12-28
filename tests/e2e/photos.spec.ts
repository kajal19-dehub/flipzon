import { test, expect } from '@playwright/test'
test('catalog shows different images on hover, mouse exit and touch', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto('/shop')
  const grid = page.locator('.pieces')
  const cards = grid.locator('article[data-product^="open-air-"]')
  await expect(cards).toHaveCount(67)
  const photos = await cards.locator('img').evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (node) => {
        const img = node as HTMLImageElement
        img.loading = 'eager'
        await img.decode()
        return img.currentSrc
      }),
    ),
  )
  expect(photos).toHaveLength(134)
  expect(new Set(photos).size).toBe(134)
  const first = cards.first()
  const alt = first.locator('img').nth(1)
  await first.hover()
  await expect(alt).toHaveCSS('opacity', '1')
  await first.getByRole('button', { name: 'Switch image' }).click()
  await expect(alt).toHaveCSS('opacity', '0')
  await page.mouse.move(0, 0)
  await first.hover()
  await expect(alt).toHaveCSS('opacity', '1')
  await page.mouse.move(0, 0)
  await expect(alt).toHaveCSS('opacity', '0')
  const mobile = await browser.newPage({
    baseURL,
    hasTouch: true,
    viewport: { width: 375, height: 810 },
  })
  try {
    await mobile.goto('/shop/women')
    const card = mobile.locator('.pieces article').first()
    const button = card.getByRole('button', { name: 'Switch image' })
    await button.tap()
    await expect(card.locator('img').nth(1)).toHaveCSS('opacity', '1')
    await button.tap()
    await expect(card.locator('img').nth(1)).toHaveCSS('opacity', '0')
  } finally {
    await mobile.close()
  }
})
