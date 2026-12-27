import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('responsive themes, image delivery and controls', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/discover')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 17, 17)')
  for (const color of ['Light', 'Dark']) {
    await page.getByRole('button', { name: 'Theme' }).click()
    await page.getByText(color, { exact: true }).click()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-mode', color)
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.locator('.controls button')).toHaveCount(7)
      await page.locator('.hero').focus()
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          Array.from(document.images).map((im) => {
            const copy = new Image()
            copy.src = im.src
            return copy.decode()
          }),
        )
      })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
      await page.waitForTimeout(420)
      await page.screenshot({ path: '.local/' + color + width + '.png' })
    }
    const issues = (await new AxeBuilder({ page }).withRules(['color-contrast']).analyze())
      .violations
    expect(issues.map((i) => i.nodes.map((n) => n.target))).toEqual([])
  }
  await page.locator('.hero').press('ArrowRight')
  await expect(page.locator('.hero .label')).toContainText('Fashion')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(page.locator('.controls button')).toHaveCount(6)
  await page.goto('/sell')
  expect(errors).toEqual([])
  await expect(page.locator('.hero')).toContainText('FLIPZON SELLER STUDIO')
  await expect(page.locator('.hero')).not.toContainText(/SAMPLE DATA|₹18,760/)
})
