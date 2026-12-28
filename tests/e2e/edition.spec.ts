import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('Flipzon collection, menu, responsive themes and shopping bag', async ({ page }) => {
  test.setTimeout(180000)
  await page.goto('/')
  const main = page.getByRole('main')
  await expect(page.locator('header .wordmark')).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready.then(() => true))
  const wordmark = await page.locator('header .wordmark').boundingBox()
  const accessories = await page.locator('header nav a').last().boundingBox()
  if (accessories && wordmark)
    expect(accessories.x + accessories.width + 12).toBeLessThan(wordmark.x)
  await expect(main.locator('.pieces').first().locator('article')).toHaveCount(8)
  const campaign = main.getByRole('region', { name: 'Seasonal collections' })
  await expect(campaign.getByRole('heading')).toHaveText('City in Motion')
  await campaign.getByRole('button', { name: 'Next collection' }).click()
  await expect(campaign.getByRole('link', { name: 'Shop men' })).toHaveAttribute(
    'href',
    '/shop/men',
  )
  await campaign.getByRole('button', { name: 'Show Final Touches' }).click()
  await expect(campaign.getByRole('link', { name: 'Shop accessories' })).toHaveAttribute(
    'href',
    '/shop/accessories',
  )
  await campaign.getByRole('button', { name: 'Next collection' }).click()
  await expect(campaign.getByRole('heading')).toHaveText('City in Motion')
  await campaign.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 255, clientY: 140 }],
  })
  await campaign.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 68, clientY: 145 }],
  })
  await expect(campaign.getByRole('heading')).toHaveText('After Hours')
  await campaign.getByRole('button', { name: 'Previous collection' }).press('Enter')
  await expect(campaign.getByRole('heading')).toHaveText('City in Motion')
  const looks = main.getByRole('region', { name: 'Shop the look' })
  await expect(looks.getByRole('button')).toHaveCount(4)
  await looks.getByRole('button', { name: /Show outfit 3/ }).click()
  await expect(looks.getByRole('link')).toHaveCount(3)
  await expect(looks.getByRole('link', { name: /Gust Windbreaker/ })).toHaveAttribute(
    'href',
    '/products/open-air-jacket',
  )
  await expect(page.locator('body')).not.toContainText(/outno+n/i)
  for (const [width, theme] of [
    [1280, 'Light'],
    [360, 'Dark'],
  ] as const) {
    await page.setViewportSize({ width, height: 840 })
    await page.getByRole('button', { name: 'Theme' }).click()
    await page.getByRole('button', { name: theme, exact: true }).click()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-mode', theme)
    await page.waitForTimeout(1700)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    await page.screenshot({ path: '.local/edition-' + width + '.png' })
    const issues = (await new AxeBuilder({ page }).withRules(['color-contrast']).analyze())
      .violations
    expect(issues.flatMap((v) => v.nodes.map((n) => n.target))).toEqual([])
  }
  await main.getByRole('link', { name: 'Women', exact: true }).click()
  await expect(page).toHaveURL(/shop\/women$/)
  await expect(main.locator('article')).toHaveCount(28)
  await main.getByLabel('Order by').selectOption('low')
  await expect(main.locator('h3').first()).toHaveText('Twine Scarf')
  await main.getByRole('link', { name: 'Men', exact: true }).click()
  await expect(main.locator('h3').first()).toHaveText('Shade Sunglasses')
  await main.locator('article').first().getByRole('link').click()
  await expect(main.getByRole('heading', { name: 'Shade Sunglasses' })).toBeVisible()
  await main.getByRole('button', { name: 'Add to cart' }).first().click()
  await page.getByText('Review cart').click()
  await expect(page.getByRole('link', { name: 'Bag (1)', exact: true })).toBeVisible()
  await expect(page.locator('.cart-item')).toContainText('Shade Sunglasses')
  await page.getByRole('button', { name: 'Shop', exact: true }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Lookbook' }).click()
  await expect(main.locator('.look-list a')).toHaveCount(6)
  await page.getByRole('button', { name: 'Shop', exact: true }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/signup$/)
  await page.locator('header').getByRole('link', { name: 'Login' }).click()
  await expect(page).toHaveURL(/login$/)
})
