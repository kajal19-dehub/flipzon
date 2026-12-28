import { PrismaClient, Prisma } from '@prisma/client'
import { z } from 'zod'
export function databaseUrl(value: string) {
  const url = new URL(value)
  // Supabase transaction pooling cannot reuse named prepared statements.
  if (
    ['postgres:', 'postgresql:'].includes(url.protocol) &&
    url.hostname.endsWith('.pooler.supabase.com') &&
    url.port === '6543'
  ) {
    url.searchParams.set('pgbouncer', 'true')
    return url.href
  }
  return value
}
export const env = z
  .object({
    DATABASE_URL: z.url().transform(databaseUrl),
    AUTH_SECRET: z.string().min(32),
    APP_URL: z.url(),
    DEMO: z.enum(['true', 'false']).default('false'),
  })
  .parse(process.env)
export const demo = env.DEMO === 'true'
// Keep historical, uncharged orders out of storefront reporting.
export const reportableOrders = demo ? {} : { status: { not: 'demo' } }
export function paymentLabel(status: string) {
  if (status === 'demo') return 'Test order · No charge'
  if (status === 'paid') return 'Razorpay test payment'
  return status
}
if (demo && !['localhost', '127.0.0.1'].includes(new URL(env.APP_URL).hostname))
  throw Error('DEMO is restricted to localhost')
const globalDb = globalThis as typeof globalThis & { db?: PrismaClient }
export const db = (globalDb.db ??= new PrismaClient({ datasourceUrl: env.DATABASE_URL }))
export type Tx = Prisma.TransactionClient
export function ensure(ok: unknown, message = 'Access denied'): asserts ok {
  if (!ok) throw new Problem(message)
}
export class Problem extends Error {}
export { money } from './shared'
