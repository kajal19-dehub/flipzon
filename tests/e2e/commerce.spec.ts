import { test, expect, type Page } from '@playwright/test'
import 'dotenv/config'
import { db, demo } from '../../src/lib/db'
import { money } from '../../src/lib/shared'
import { randomUUID } from 'crypto'
async function login(page: Page, role: string) {
  expect(demo).toBe(true)
  await page.goto('/login')
  await page.locator('[name=email]').fill(role + '@flipzon.test')
  await page.locator('[name=password]').fill('Flipzon!Demo42')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(role === 'buyer' ? /\/dashboard$/ : /seller\/dashboard/, {
    timeout: 40000,
  })
}
function click(p: Page, name: string) {
  return p.getByRole('button', { name, exact: true }).first().click()
}
test('buyer purchase to seller fulfilment', async ({ page }) => {
  test.setTimeout(240000)
  await page.goto('/products/orbit-mini-earbuds')
  await click(page, 'Add to cart')
  const drawer = page.getByRole('dialog')
  await expect(drawer.locator('img')).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Buy now' })).toHaveAttribute('href', '/checkout')
  await page.getByText('Review cart').click()
  await expect(page.getByRole('link', { name: 'Buy now' })).toBeVisible()
  await login(page, 'buyer')
  await expect
    .poll(() => db.pick.count({ where: { kind: 'cart', userId: 'buyer', variantId: 'v1-0' } }))
    .toBe(1)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const search = page.getByRole('textbox', { name: 'Search products' })
  await search.fill('Cloud Wireless')
  await search.press('Enter')
  const recent = page.waitForResponse((response) => response.url().endsWith('/api/do/recent'))
  await page.locator('article h3 a').first().click()
  await expect(page.getByText('SKU FZ-0-0')).toBeVisible()
  expect((await recent).ok()).toBe(true)
  await click(page, 'Add to cart')
  await page.getByText('Review cart').click()
  await expect(page.getByRole('link', { name: /Orbit Mini/ })).toBeVisible()
  await expect(page.locator('.cart-item img')).toHaveCount(2)
  await expect(page.locator('.cart-amount')).toHaveCount(2)
  await page.getByRole('link', { name: 'Buy now' }).click()
  await page.getByRole('button', { name: /Continue to test payment/ }).click()
  await page.getByRole('button', { name: 'Cancel payment', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, cancel payment' }).click()
  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.locator('.cart-item')).toHaveCount(2)
  await page.getByRole('link', { name: 'Buy now' }).click()
  await page.getByRole('button', { name: /Continue to test payment/ }).click()
  await page.getByRole('button', { name: /Simulate order/ }).click()
  await expect(page.getByRole('heading', { name: 'Test order placed' })).toBeVisible()
  await page.getByRole('link', { name: 'Order details' }).click()
  await expect(page.getByText('Download receipt')).toBeVisible()
  const id = page.url().split('/').pop()!
  expect((await page.request.get('/api/receipt/' + id)).status()).toBe(200)
  const parcel = await db.parcel.findFirstOrThrow({ where: { purchaseId: id, storeId: 'seller' } })
  await page.context().clearCookies()
  await login(page, 'seller')
  expect((await page.request.get('/api/receipt/' + id)).status()).toBe(404)
  await page.goto('/seller/orders/' + parcel.id)
  await click(page, 'Mark packed')
  await page.getByLabel('Tracking reference').fill('Demo tracking')
  await click(page, 'Mark shipped')
  await click(page, 'Mark delivered')
  await expect(page.getByText(parcel.id + ' · delivered')).toBeVisible()
})
test('guest cart totals, checkout, isolated order and receipt', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/cart')
  const main = page.getByRole('main')
  await expect(main.getByText(/sign in/i)).toHaveCount(0)
  await expect(main.getByText('Your cart is empty')).toBeVisible()
  const recentRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/do/recent')) recentRequests.push(request.url())
  })
  await page.goto('/products/orbit-mini-earbuds')
  await click(page, 'Add to cart')
  await page.getByText('Review cart').click()
  expect(recentRequests).toHaveLength(0)
  await expect(main.getByText(/sign in/i)).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  const variant = await db.variant.findUniqueOrThrow({ where: { id: 'v1-0' } })
  await expect
    .poll(() =>
      page.locator('.cart-thumb img').evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
  const amount = page.locator('.cart-amount strong')
  await expect(amount).toHaveText(money(variant.price))
  await click(page, 'Increase quantity')
  await expect(amount).toHaveText(money(variant.price * 2))
  await page.reload()
  await expect(amount).toHaveText(money(variant.price * 2))
  await expect(page.locator('.cart-summary dl div').first().locator('dd')).toHaveText(
    money(variant.price * 2),
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole('link', { name: 'Buy now' }).click()
  await expect(page.getByRole('heading', { name: 'Payment options' })).toBeVisible()
  await expect(page.getByText(/Razorpay · Unavailable/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  for (const [k, v] of Object.entries({
    email: 'buyer@flipzon.test',
    name: 'Guest Tester',
    phone: '9999999999',
    street: 'Test Lane',
    city: 'Delhi',
    state: 'Delhi',
    pin: '110001',
  }))
    await main.locator('input[name=' + k + ']').fill(v)
  const expected = await page.locator('.cart-total dd').innerText()
  await page.getByRole('button', { name: /Continue to test payment/ }).click()
  await expect(page).toHaveURL(/checkout\/pay\?id=/)
  const id = new URL(page.url()).searchParams.get('id')!
  const order = await db.purchase.findUniqueOrThrow({ where: { id } })
  expect(order.userId).toBeNull()
  expect(order.guestHash).toBeTruthy()
  expect(money(order.total)).toBe(expected)
  const headers = { origin: process.env.APP_URL! }
  await request.post('/api/do/pick', { headers, data: { kind: 'cart', variantId: 'v1-0' } })
  expect((await request.post('/api/do/pay-demo', { headers, data: { id } })).status()).toBe(403)
  await page.goto('/cart')
  await page.getByRole('link', { name: 'Resume payment' }).click()
  await page.getByRole('button', { name: /Simulate order/ }).click()
  await expect(page.getByRole('heading', { name: 'Test order placed' })).toBeVisible()
  await page.getByRole('link', { name: 'Order details' }).click()
  await expect(page.getByText('Download receipt')).toBeVisible()
  expect((await page.request.get('/api/receipt/' + id)).status()).toBe(200)
  expect((await request.get('/api/receipt/' + id)).status()).toBe(404)
  await page.goto('/returns/purchases')
  await expect(page.getByText(/Orbit Mini/)).toBeVisible()
  const part = await db.parcel.findFirstOrThrow({ where: { purchaseId: id } })
  const refund = { headers, data: { id: part.id, reason: 'Testing guest cancellation' } }
  expect((await request.post('/api/do/refund', refund)).status()).toBe(403)
  expect((await page.request.post('/api/do/refund', refund)).status()).toBe(200)
  await page.goto('/cart')
  await expect(main.getByText('Your cart is empty')).toBeVisible()
  await page.goto('/products/orbit-mini-earbuds')
  await click(page, 'Add to cart')
  await page.getByText('Review cart').click()
  await expect(amount).toHaveText(money(variant.price))
  await click(page, 'Remove')
  await expect(main.getByText('Your cart is empty')).toBeVisible()
})
test('guest can cancel from the cart and start again, including after a stale hold', async ({
  page,
  request,
}) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/products/open-air-loops')
  await click(page, 'Add to cart')
  await page.getByRole('dialog').getByRole('link', { name: 'Buy now' }).click()
  const begin = async () => {
    for (const [name, value] of Object.entries({
      email: 'hold@example.test',
      name: 'Buyer Test',
      phone: '9999999999',
      street: 'Test Lane',
      city: 'Delhi',
      state: 'Delhi',
      pin: '110001',
    }))
      await page.locator('main input[name=' + name + ']').fill(value)
    await page.getByRole('button', { name: /Continue to test payment/ }).click()
    await expect(page).toHaveURL(/checkout\/pay\?id=/)
    return new URL(page.url()).searchParams.get('id')!
  }
  const id = await begin()
  const other = { headers: { origin: process.env.APP_URL! }, data: { id } }
  expect((await request.post('/api/do/cancel-payment', other)).status()).toBe(403)
  await page.goto('/orders/' + id)
  await expect(page.getByRole('button', { name: 'Cancel payment' })).toBeVisible()
  await page.goto('/cart')
  await click(page, 'Cancel payment')
  await click(page, 'Keep payment')
  await expect(page.getByRole('link', { name: 'Resume payment' })).toBeVisible()
  await click(page, 'Cancel payment')
  await click(page, 'Yes, cancel payment')
  await expect(page.getByRole('link', { name: 'Buy now' })).toBeVisible()
  await expect(page.locator('.cart-item')).toHaveCount(1)
  expect((await db.purchase.findUniqueOrThrow({ where: { id } })).status).toBe('cancelled')
  await page.getByRole('link', { name: 'Buy now' }).click()
  const second = await begin()
  expect(second).not.toBe(id)
  await db.purchase.update({ where: { id: second }, data: { expires: new Date(0) } })
  await page.goto('/cart')
  await expect(page.getByRole('link', { name: 'Buy now' })).toBeVisible()
  expect((await db.purchase.findUniqueOrThrow({ where: { id: second } })).status).toBe('expired')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
test('seller creates draft then publishes', async ({ page, browser }) => {
  test.setTimeout(180000)
  await login(page, 'seller')
  const title = 'Test audio ' + randomUUID().slice(0, 8)
  const missing = await page.request.post('/api/upload', {
    headers: { origin: process.env.APP_URL! },
    data: Buffer.from('untrusted'),
  })
  expect(missing.status()).toBe(503)
  await page.goto('/seller/products/new')
  for (const k of [
    'title',
    'brand',
    'manufacturer',
    'subcategory',
    'description',
    'specs',
    'shipping',
    'weight',
    'dimensions',
    'warranty',
    'returns',
    'tax',
  ])
    await page.locator('input[name=' + k + ']').fill(k === 'title' ? title : 'Sample value')
  await page.locator('input[name=subcategory]').fill('Women')
  await page.locator('input[name=cost]').fill('250')
  for (const [name, value] of Object.entries({ sku: randomUUID(), price: '399', mrp: '499' }))
    await page.getByLabel(name, { exact: true }).fill(value)
  await click(page, 'Use sample headphones image')
  await click(page, 'Save product')
  await expect(page.getByText(title + ' · draft')).toBeVisible()
  const p = await db.product.findFirstOrThrow({ where: { title } })
  const shopper = await browser.newPage()
  await login(shopper, 'buyer')
  await shopper.goto('/shop')
  await expect(shopper.getByText(title, { exact: true })).toHaveCount(0)
  await page.goto('/seller/products/' + p.id + '/edit')
  await page.locator('[name=status]').selectOption('published')
  await click(page, 'Save product')
  await expect(page.getByText(title + ' · published')).toBeVisible()
  for (const path of ['/shop', '/shop/women', '/dashboard']) {
    await shopper.goto(path)
    await expect(shopper.getByText(title, { exact: true })).toBeVisible()
  }
  await page.goto('/products/' + p.slug)
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  const result = await page.request.post('/api/do/listing', {
    headers: { origin: process.env.APP_URL! },
    data: { archive: p.id },
  })
  expect(result.ok()).toBeTruthy()
  await shopper.goto('/shop')
  await expect(shopper.getByText(title, { exact: true })).toHaveCount(0)
  await shopper.close()
})
test('wishlist persists through reload and login, then removes for buyers', async ({ page }) => {
  await page.goto('/shop/women')
  const card = page.locator('[data-product="open-air-lily"]')
  await card.getByRole('button', { name: 'Add to wishlist' }).click()
  await expect(card.getByRole('button', { name: 'Remove from wishlist' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.goto('/wishlist')
  await expect(page.getByText('Lily Wrap Dress', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Remove from wishlist' }).click()
  await expect(page.getByText('Nothing here yet.')).toBeVisible()
  await page.goto('/products/open-air-lily')
  await page.getByRole('button', { name: 'Add to wishlist' }).first().click()
  await expect(page.getByRole('link', { name: 'View wishlist' })).toBeVisible()
  await login(page, 'buyer')
  await expect(page.locator('.dashboard-links a[href="/wishlist"] strong')).toHaveText('1')
  await page.goto('/wishlist')
  await page.getByRole('button', { name: 'Remove from wishlist' }).click()
  await expect(page.getByText('Nothing here yet.')).toBeVisible()
  await page.goto('/products/open-air-lily')
  await page.getByRole('button', { name: 'Add to wishlist' }).first().click()
  await page.getByRole('link', { name: 'View wishlist' }).click()
  await expect(page.getByText('Lily Wrap Dress', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByText('Nothing here yet.')).toBeVisible()
})
test('FAQ chat and deletion', async ({ page }) => {
  await page.goto('/')
  await click(page, 'Savia')
  await click(page, 'Gifts under ₹2000')
  await expect(page.locator('.chatlog a')).toHaveCount(6)
  await expect(page.locator('.chatlog')).toContainText('in-stock matches')
  await click(page, 'Returns')
  await expect(page.getByText(/Refund requests require review/)).toBeVisible()
  await click(page, 'Delete history')
  await expect(page.getByText(/Refund requests require review/)).toHaveCount(0)
})
