import { afterEach, expect, test, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { authCommand } from '@/features/auth'
import { flush } from '@/features/mail'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function signup() {
  return {
    email: randomUUID() + '@example.test',
    name: 'Priya Test',
    role: 'buyer',
    password: 'Secure123',
    confirm: 'Secure123',
    consent: 'on',
  }
}

function mockProvider() {
  const out: { to: string; subject: string; html: string; from: string; key: string | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body))
      out.push({ ...body, key: new Headers(options.headers).get('Idempotency-Key') })
      return Response.json({ id: randomUUID() })
    }),
  )
  vi.stubEnv('EMAIL_FROM', 'Flipzon <hello@example.test>')
  vi.stubEnv('RESEND_API_KEY', 'test-only')
  return out
}

test('a signup dispatches one personal greeting and a separate verification email to the submitted address', async () => {
  const messages = mockProvider()
  const data = signup()
  const ids: string[] = []
  const schedule = (batch: string[]) => ids.push(...batch)
  const notice = await authCommand('signup', data, null, schedule)
  expect(notice).toMatchObject({ message: expect.stringContaining('Check your inbox') })
  expect(await authCommand('signup', data, null, schedule)).toEqual(notice)
  expect(ids).toHaveLength(2)
  // Simulate a database clock slightly ahead of the application.
  await db.mail.updateMany({
    where: { id: { in: ids } },
    data: { next: new Date(Date.now() + 5000) },
  })
  await Promise.all([flush(ids), flush(ids)])
  await flush(ids)
  expect(messages).toHaveLength(2)
  for (const m of messages) {
    expect(m.to).toBe(data.email)
    expect(m.from).toBe('Flipzon <hello@example.test>')
    expect(ids).toContain(m.key)
  }
  const greeting = messages.find((m) => m.subject === 'Welcome to Flipzon!')
  expect(greeting?.html).toContain('Hello Priya,')
  expect(greeting?.html).not.toContain('token=')
  expect(messages.find((m) => m.subject === 'Verify your email')?.html).toContain(
    '/verify-email?confirm=1#token=',
  )
  expect(await db.mail.count({ where: { recipient: data.email, state: 'sent', body: '' } })).toBe(2)
})

test('a fresh verification request recovers a local-only greeting once after setup', async () => {
  const data = { ...signup(), role: 'seller' }
  const local: string[] = []
  await authCommand('signup', data, null, (ids) => local.push(...ids))
  await flush(local)
  const messages = mockProvider()
  for (let n = 0; n < 2; n++) {
    const batch: string[] = []
    await authCommand('resend', { email: data.email }, null, (ids) => batch.push(...ids))
    await flush(batch)
  }
  expect(messages.filter((m) => m.subject === 'Welcome to Flipzon Seller!')).toHaveLength(1)
  expect(messages.filter((m) => m.subject === 'Verify your email')).toHaveLength(2)
  expect(messages.every((m) => m.to === data.email)).toBe(true)
  expect(
    await db.mail.count({
      where: { recipient: data.email, state: 'local', subject: 'Verify your email' },
    }),
  ).toBe(1)
})

test('provider failure leaves the greeting queued and retries with the same idempotency key', async () => {
  const messages = mockProvider()
  const data = signup()
  const ids: string[] = []
  await authCommand('signup', data, null, (batch) => ids.push(...batch))
  const greeting = await db.mail.findFirstOrThrow({
    where: { recipient: data.email, subject: 'Welcome to Flipzon!' },
  })
  const failed = vi.fn(async () =>
    Response.json({ name: 'rate_limit_exceeded', message: 'Retry later' }, { status: 429 }),
  )
  const accepted = globalThis.fetch
  vi.stubGlobal('fetch', failed)
  await flush([greeting.id])
  await flush([greeting.id])
  expect(failed).toHaveBeenCalledTimes(1)
  const queued = await db.mail.findUniqueOrThrow({ where: { id: greeting.id } })
  expect(queued.state).toBe('queued')
  expect(queued.body).toBe(greeting.body)
  expect(queued.next.getTime()).toBeGreaterThan(Date.now())
  await db.mail.update({ where: { id: greeting.id }, data: { next: new Date(0) } })
  vi.stubGlobal('fetch', accepted)
  await flush(ids)
  expect(messages.find((m) => m.subject === greeting.subject)?.key).toBe(greeting.id)
  expect(await db.mail.count({ where: { recipient: data.email, state: 'sent' } })).toBe(2)
})
