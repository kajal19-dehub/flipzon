import { PrismaClient, Prisma } from '@prisma/client'
import { z } from 'zod'
export const env = z
  .object({
    DATABASE_URL: z.url(),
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
export const db = (globalDb.db ??= new PrismaClient())
export type Tx = Prisma.TransactionClient
export function ensure(ok: unknown, message = 'Access denied'): asserts ok {
  if (!ok) throw new Problem(message)
}
export class Problem extends Error {}
export { money } from './shared'
