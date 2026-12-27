import { db, ensure } from '@/lib/db'
import { Actor, allow, audit, Input } from './auth'
import { mail } from './mail'
import { updateStatus } from './orders'
import { rating } from './shopping'
import { paymentMode, provider, reconcile, serial } from './payments'
import { z } from 'zod'
async function refund(id: string, actor: string) {
  const r = await db.refund.findUniqueOrThrow({
    where: { id },
    include: { parcel: { include: { purchase: true } } },
  })
  const p = r.parcel
  ensure(['returned', 'cancelled'].includes(p.status), 'Wait for seller confirmation of return')
  ensure(['requested', 'pending'].includes(r.status), 'Review refund status')
  const demo = p.purchase.status === 'demo'
  let providerId = r.provider,
    status = 'simulated'
  if (!demo) {
    const payment = p.purchase.payment
    ensure(
      p.purchase.status === 'paid' &&
        payment &&
        /^pay_\w+$/.test(payment) &&
        paymentMode() === 'test',
    )
    const response = r.provider
      ? await provider('refunds/' + r.provider)
      : await provider('payments/' + payment + '/refund', { amount: p.amount, receipt: id }, id)
    const result = z
      .object({
        id: z.string().regex(/^rfnd_\w+$/),
        status: z.enum(['processed', 'pending', 'failed']),
        payment_id: z.literal(payment),
        amount: z.literal(p.amount),
      })
      .parse(response)
    providerId = result.id
    status = result.status
  }
  await serial(async (t) => {
    const changed = await t.refund.updateMany({
      where: { id, status: { in: ['requested', 'pending'] } },
      data: { status, provider: providerId },
    })
    if (!changed.count) return
    await audit(t, actor, 'refund ' + status, id)
    if (status === 'processed' || status === 'simulated') {
      await t.ledger.create({
        data: { parcelId: p.id, kind: 'refund', gross: -p.amount, deduction: -p.fee },
      })
      await updateStatus(t, p.id, 'refunded', actor)
    }
  })
  return { message: 'Refund status · ' + status }
}
export async function administer(d: Input, u: Actor | null) {
  allow(u, 'admin')
  const action = z
    .enum([
      'approve',
      'suspend',
      'enable',
      'disable',
      'block',
      'publish',
      'hide-review',
      'show-review',
      'category',
      'resolve-support',
      'settings',
      'refund',
      'reconcile',
      'create-category',
    ])
    .parse(d.action)
  const id = z.string().min(1).max(100).parse(d.id)
  if (action === 'refund' || action === 'reconcile') {
    await audit(db, u.id, action + ' request', id)
    if (action === 'refund') return refund(id, u.id)
    await reconcile(id)
    return { message: 'Payment records checked' }
  }
  await db.$transaction(async (t) => {
    switch (action) {
      case 'approve':
      case 'suspend': {
        const status = action === 'approve' ? 'approved' : 'suspended'
        const s = await t.store.update({
          where: { id },
          data: { status },
          include: { owner: true },
        })
        await mail(
          t,
          s.owner.email,
          'approval:' + s.id + s.updatedAt.getTime(),
          'Seller account ' + status,
          'Your store is ' + status + '.',
          '/seller/dashboard',
        )
        break
      }
      case 'enable':
      case 'disable':
        ensure(
          (
            await t.user.updateMany({
              where: { id, role: { not: 'admin' } },
              data: { disabled: action === 'disable', version: { increment: 1 } },
            })
          ).count,
        )
        break
      case 'block':
      case 'publish':
        await t.product.update({ where: { id }, data: { blocked: action === 'block' } })
        break
      case 'show-review':
      case 'hide-review': {
        const r = await t.review.update({
          where: { id },
          data: { visible: action === 'show-review' },
        })
        await rating(t, r.productId)
        break
      }
      case 'category':
        await t.category.update({ where: { id }, data: { active: d.active === 'true' } })
        break
      case 'create-category': {
        const name = z
          .string()
          .trim()
          .regex(/^[a-zA-Z0-9 ]{2,40}$/)
          .parse(d.name)
        await t.category.create({ data: { id: name.toLowerCase().replaceAll(' ', '-'), name } })
        break
      }
      case 'resolve-support':
        await t.supportRequest.update({ where: { id, resolved: false }, data: { resolved: true } })
        break
      case 'settings': {
        const bps = z.coerce.number().int().min(0).max(10000)
        const data = z
          .object({
            fee: bps,
            tax: bps,
            days: z.coerce.number().int().min(0).max(365),
            shipping: z.coerce.number().int().min(0).max(10000000),
            settlement: z.string().min(2).max(250),
            banner: z.string().max(300),
          })
          .parse(d)
        await t.policy.upsert({
          where: { id: 'main' },
          create: { id: 'main', ...data },
          update: data,
        })
        break
      }
    }
    await audit(t, u.id, action, id)
  })
  return { message: 'Updated' }
}
