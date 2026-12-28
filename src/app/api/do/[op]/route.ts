import { after } from 'next/server'
import { flush } from '@/features/mail'
import { guest, mergeGuest, saveGuest } from '@/features/guest'
import { contact } from '@/features/support'
import { administer } from '@/features/admin'
import { sellerAction } from '@/features/seller'
import { requestRefund } from '@/features/orders'
import { paymentCommand } from '@/features/payments'
import { shopping, pickOps } from '@/features/shopping'
import { listing } from '@/features/catalog'
import { current, registrationReceipt } from '@/lib/session'
import { env, Problem } from '@/lib/db'
import { authCommand, limit } from '@/features/auth'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
export async function POST(req: Request, { params }: { params: Promise<{ op: string }> }) {
  if (req.headers.get('origin') !== env.APP_URL) return new Response(null, { status: 403 })
  try {
    if (Number(req.headers.get('content-length')) > 120000)
      return new Response(null, { status: 413 })
    const { op } = await params
    const u = await current()
    const source = u?.id || req.headers.get('x-real-ip') || 'local'
    await limit('api:' + source, 150)
    const d = z.record(z.string(), z.string().max(50000)).parse(await req.json().catch(() => null))
    if (!u && op === 'checkout') await limit('guest-checkout:' + source, 8)
    if (op === 'contact') return Response.json(await contact(d, source))
    if (!u && d.kind === 'wishlist') return Response.json(await saveGuest(op, d))
    if (!u && d.kind === 'cart' && ['pick', 'quantity', 'remove'].includes(op))
      return Response.json(await guest(op, d))
    if (u?.role === 'buyer' && op === 'merge') return Response.json(await mergeGuest(u.id))
    const result =
      op === 'admin'
        ? await administer(d, u)
        : ['stock', 'fulfill', 'coupon', 'stop-coupon'].includes(op)
          ? await sellerAction(op, d, u)
          : op === 'refund'
            ? await requestRefund(d, u)
            : [
                  'checkout',
                  'confirm',
                  'retry',
                  'reconcile',
                  'pay-demo',
                  'cancel-payment',
                  'expire-payment',
                ].includes(op)
              ? await paymentCommand(op, d, u)
              : pickOps.includes(op)
                ? await shopping(op, d, u)
                : op === 'listing'
                  ? await listing(d, u)
                  : await authCommand(op, d, u, (ids) => after(() => flush(ids)))
    if (op === 'signup')
      return Response.json({ registration: await registrationReceipt(d.name, d.role) })
    return Response.json(result)
  } catch (e) {
    if (e instanceof z.ZodError) {
      const passwordIssue = e.issues.find((issue) => issue.path[0] === 'password')
      if (passwordIssue) return Response.json({ error: passwordIssue.message }, { status: 400 })
      return Response.json(
        { error: e.issues.map((i) => i.path.join('.') + ' — ' + i.message).join(' · ') },
        { status: 400 },
      )
    }
    if (e instanceof Problem) return Response.json({ error: e.message }, { status: 403 })
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ['P2002', 'P2025', 'P2034'].includes(e.code)
    )
      return Response.json(
        { error: 'This changed or already exists. Refresh and try again.' },
        { status: 409 },
      )
    console.error('Command failed', e instanceof Error ? e.name : 'Unknown')
    return Response.json({ error: 'Request failed. Please retry.' }, { status: 500 })
  }
}
