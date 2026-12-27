import { expect, test } from 'vitest'
import { authCommand, login, allow } from '@/features/auth'
import { options } from '@/lib/session'
import { db, demo } from '@/lib/db'
import { read, flush } from '@/features/mail'
import { randomUUID } from 'crypto'
const password = 'ValidExample123!'
async function token(recipient: string, subject: string) {
  const m = await db.mail.findFirstOrThrow({
    where: { recipient, subject },
    orderBy: { createdAt: 'desc' },
  })
  expect(m.body).not.toContain('token=')
  return read(m.body).split('token=')[1].slice(0, 64)
}
test('verification, welcome once, protected roles and recovery', async () => {
  expect(demo && !process.env.RESEND_API_KEY).toBe(true)
  for (const role of ['buyer', 'seller']) {
    const email = randomUUID() + '@example.test',
      data = { name: 'Test Shopper', email, password, confirm: password, role, consent: 'on' }
    await expect(authCommand('signup', { ...data, role: 'admin' }, null)).rejects.toThrow()
    const response = await authCommand('signup', data, null)
    expect(await authCommand('signup', data, null)).toEqual(response)
    expect(await login(email, password, 'browser')).toBeNull()
    const verify = { token: await token(email, 'Verify your email') }
    await authCommand('verify-email', verify, null)
    await expect(authCommand('verify-email', verify, null)).rejects.toThrow()
    expect((await login(email, password, 'browser'))?.role).toBe(role)
    const u = await db.user.findUniqueOrThrow({ where: { email }, include: { store: true } })
    expect(() => allow(u, 'admin')).toThrow()
    const alternate = 'a' + email
    const recovery = await authCommand('forgot-email', { email: alternate }, null)
    await authCommand('alternate', { email: alternate }, u)
    await authCommand('verify-email', { token: await token(alternate, 'Verify your email') }, null)
    expect(await authCommand('forgot-email', { email: alternate }, null)).toEqual(recovery)
    const reset = {
      token: await token(alternate, 'Reset your password'),
      password: 'Reset123',
      confirm: 'Reset123',
    }
    await authCommand('reset-password', reset, null)
    await expect(authCommand('reset-password', reset, null)).rejects.toThrow()
    expect(await login(email, password, 'browser')).toBeNull()
    const updated = await login(email, reset.password, 'browser')
    expect(updated?.version).toBe(1)
    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { store: true } })
    await authCommand(
      'password',
      { current: reset.password, password: 'Change12', confirm: 'Change12' },
      user,
    )
    expect((await login(email, 'Change12', 'browser'))?.version).toBe(2)
    expect(await db.mail.count({ where: { key: 'welcome:' + u.id } })).toBe(1)
  }
  await flush()
})

test('Google callback requires a verified identity and reuses only the matching buyer', async () => {
  const email = randomUUID() + '@example.test'
  const id = randomUUID()
  const callback = options.callbacks?.signIn
  if (!callback) throw Error('Missing sign-in callback')
  const signIn = (providerAccountId: string, verified = true, address = email) => {
    const profile = { email: address, email_verified: verified }
    return callback({
      account: { type: 'oauth', provider: 'google', providerAccountId },
      profile,
      user: { id: providerAccountId, email: address, name: 'Test Buyer' },
    })
  }
  expect(await signIn(id, false)).toBe(false)
  expect(await db.user.findUnique({ where: { email } })).toBeNull()
  expect(await signIn(id)).toBe(true)
  expect(await signIn(id)).toBe(true)
  const buyer = await db.user.findUniqueOrThrow({ where: { email } })
  expect(buyer).toMatchObject({ role: 'buyer', google: id, verified: true })
  expect(await db.mail.count({ where: { key: 'welcome:' + buyer.id } })).toBe(1)
  expect(await signIn(randomUUID())).toBe(false)
  expect(await signIn(randomUUID(), true, 'buyer@flipzon.test')).toBe(false)
})
