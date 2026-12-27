import { test, expect } from '@playwright/test'
import 'dotenv/config'
import { db, demo } from '../../src/lib/db'
import { read } from '../../src/features/mail'
import { randomUUID } from 'crypto'
test('branded login, buyer signup and email recovery links', async ({ page }) => {
  const main = page.getByRole('main')
  const google = main.getByRole('button', { name: 'Log in with Google' })
  await page.setViewportSize({ width: 360, height: 820 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(main.locator('form .logo svg')).toBeVisible()
  await expect(main.getByText(/Don’t have an account/)).toBeVisible()
  await expect(main.getByText(/Resend verification|Forgot email/i)).toHaveCount(0)
  const password = main.locator('input[name=password]')
  await main.getByRole('button', { name: 'Show password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await main.getByRole('button', { name: 'Hide password' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  const providers = await (await page.request.get('/api/auth/providers')).json()
  if (providers.google) await expect(google).toBeEnabled()
  else {
    await expect(google).toBeDisabled()
    await expect(google).toHaveAccessibleDescription(/currently unavailable/)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await main.getByRole('link', { name: 'Forgot password?' }).click()
  await main.getByRole('link', { name: 'Forgot email?' }).click()
  await expect(main.getByLabel('Verified alternate email')).toBeVisible()
  await expect(main.locator('form .logo')).toBeVisible()
  await expect(main.getByText(/Resend verification/i)).toHaveCount(0)
  await main.getByRole('link', { name: 'Back to sign in' }).click()
  await main.getByRole('link', { name: 'Create an account' }).click()
  await expect(main.getByLabel('Account type')).toHaveValue('buyer')
  await page.goto('/login?intent=seller')
  await expect(google).toHaveCount(0)
  await main.getByRole('link', { name: 'Create an account' }).click()
  await expect(main.getByLabel('Account type')).toHaveValue('seller')
})
test('reset and change forms return just the short password error', async ({ request }) => {
  for (const op of ['reset-password', 'password']) {
    const response = await request.post('/api/do/' + op, {
      headers: { origin: process.env.APP_URL! },
      data: { password: 'Short12', confirm: 'Short12' },
    })
    expect(response.status()).toBe(400)
    expect(await response.json()).toEqual({ error: 'Password too small' })
  }
})
test('buyer and seller registration', async ({ page }) => {
  expect(demo && !process.env.RESEND_API_KEY).toBeTruthy()
  for (const role of ['buyer', 'seller']) {
    const email = randomUUID() + '@example.test',
      password = 'Valid123'
    await page.goto('/signup?intent=' + role)
    for (const [key, val] of Object.entries({
      email,
      password,
      confirm: password,
      name: 'Test Member',
    }))
      await page.locator('[name=' + key + ']').fill(val)
    await page.getByRole('checkbox').check()
    await expect(page.getByText(/Use 8–128 characters/)).toBeVisible()
    const submit = page.getByRole('button', { name: 'Create account' })
    await page.locator('[name=password]').fill('abcdefg')
    await submit.click()
    await expect(page.locator('main form').getByRole('alert')).toHaveText('Password too small')
    await page.locator('[name=password]').fill(password)
    await submit.click()
    const route = role === 'buyer' ? '/dashboard' : '/seller/dashboard'
    const title = role === 'buyer' ? 'My dashboard' : 'Seller dashboard'
    await expect(page).toHaveURL(route)
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.locator('main')).toContainText('Test Member')
    await expect(page.locator('main')).not.toContainText('Welcome to Flipzon!')
    await expect(page.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/verify-email',
    )
    const persisted = await db.user.findUniqueOrThrow({ where: { email } })
    expect(persisted).toMatchObject({ role, verified: false, name: 'Test Member' })
    expect(persisted.password?.startsWith('$argon2')).toBe(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible()
    const denied = await page.request.post('/api/do/address', {
      headers: { origin: process.env.APP_URL! },
      data: {},
    })
    expect(denied.status()).toBe(403)
    await page.goto('/orders')
    await expect(page).toHaveURL(route)
    await expect(page.getByRole('heading', { name: 'Your orders', exact: true })).toHaveCount(0)
    await expect(page.locator('main a[href^="/orders/"]')).toHaveCount(0)
    await expect.poll(() => db.mail.count({ where: { recipient: email, state: 'local' } })).toBe(2)
    const greeting = await db.mail.findFirstOrThrow({
      where: { recipient: email, key: { startsWith: 'welcome:' } },
    })
    expect(read(greeting.body)).toContain('Hello Test,')
    const m = await db.mail.findFirstOrThrow({
      where: { recipient: email, subject: 'Verify your email' },
    })
    // A fresh browser login before verification should still be limited.
    await page.context().clearCookies()
    await page.goto('/login')
    await page.locator('[name=email]').fill(email)
    await page.locator('[name=password]').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(route)
    await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible()
    expect(await db.user.count({ where: { email } })).toBe(1)
    await page.goto(read(m.body).split('href="')[1].split('"')[0])
    await page.getByRole('button', { name: 'Verify email' }).click()
    await expect(page.getByText(/Email verified/)).toBeVisible()
    await page.goto('/login')
    await page.locator('[name=email]').fill(email)
    await page.locator('[name=password]').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(route, { timeout: 30000 })
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Verify your email' })).toHaveCount(0)
    if (role === 'buyer') {
      await expect(page.getByText('Your first order will appear here.')).toBeVisible()
      await expect(page.locator('main')).not.toContainText('Cloud Wireless Headphones')
    } else {
      await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeVisible()
    }
    await page.getByRole('link', { name: 'Manage account' }).click()
    await expect(page.locator('main')).toContainText(email)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/')
  }
})
