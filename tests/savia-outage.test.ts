import { test, expect, vi } from 'vitest'
import { env } from '@/lib/db'
import { POST } from '@/app/api/savia/route'
vi.mock('@/lib/session', () => ({ current: async () => null }))
test('a provider quota failure still returns unique affordable gift suggestions', async () => {
  vi.stubEnv('OPENAI_API_KEY', 'fixture')
  vi.stubEnv('OPENAI_MODEL', 'fixture')
  const request = vi.fn(async () =>
    Response.json({ error: { code: 'insufficient_quota' } }, { status: 429 }),
  )
  vi.stubGlobal('fetch', request)
  try {
    const result = await POST(
      new Request(env.APP_URL + '/api/savia', {
        method: 'POST',
        headers: { origin: env.APP_URL },
        body: JSON.stringify({ q: 'Gifts under ₹2000' }),
      }),
    )
    const entries = (await result.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    expect(request).toHaveBeenCalledOnce()
    expect(entries[0].cards).toHaveLength(6)
    expect(entries[1].local).toBe(true)
    expect(entries[1].text).toContain('in-stock matches')
    expect(entries.at(-1)).toEqual({ done: true })
  } finally {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})
