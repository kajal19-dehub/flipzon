import { db, money, paymentLabel } from '@/lib/db'
import type { Owner } from './guest'
import { canCancel, canReturn, ownOrder } from './orders'
import { reservationTime } from './checkout'
import { PendingPayment } from '@/components/pending-payment'
import { Form } from '@/components/form'
import { CTA } from '@/components/ui'
import Link from 'next/link'
import { notFound } from 'next/navigation'
export async function History({ owner, id }: { owner: Owner; id?: string }) {
  if (!id) {
    const orders = await db.purchase.findMany({
      where: owner,
      include: { parcels: true },
      orderBy: { createdAt: 'desc' },
    })
    return (
      <div className="stack">
        <div className="between">
          <h1>Your orders</h1>
          {'userId' in owner ? (
            <Link href="/returns/purchases">Return a purchase →</Link>
          ) : (
            <p>Guest orders on this browser</p>
          )}
        </div>
        {!orders.length && <p>No orders yet</p>}
        {orders.map((o) => (
          <Link href={'/orders/' + o.id} key={o.id} className="box between">
            <span>
              {o.createdAt.toLocaleDateString('en-IN')} · {o.id}
            </span>
            <strong>
              {money(o.total)} · {paymentLabel(o.status)}
            </strong>
            {o.parcels.map((p) => p.status).join(' / ')}
          </Link>
        ))}
      </div>
    )
  }
  const o = await ownOrder(owner, id)
  if (!o) notFound()
  const policy = await db.policy.findUnique({ where: { id: 'main' } })
  return (
    <div className="stack">
      <Link href="/orders">← All orders</Link>
      <h1>Order details</h1>
      <div className="box stack">
        <small>
          {o.id} · {o.createdAt.toLocaleString('en-IN')}
        </small>
        <h2>
          {money(o.total)} · {paymentLabel(o.status)}
        </h2>
        <p>
          Tax {money(o.tax)} · Shipping {money(o.shipping)} · Discount {money(o.discount)}
        </p>
        <p>{o.destination}</p>
        {o.status === 'pending' ? (
          <PendingPayment id={id} remaining={reservationTime(o.expires)} backToCart>
            <CTA href={'/checkout/pay?id=' + id}>Resume payment</CTA>
          </PendingPayment>
        ) : (
          ['demo', 'paid'].includes(o.status) && (
            <a href={'/api/receipt/' + id} download>
              Download receipt
            </a>
          )
        )}
      </div>
      {o.parcels.map((p) => (
        <article className="box stack" key={p.id}>
          <h2>
            {p.store.name} · {money(p.amount)}
          </h2>
          {p.lines.map((l) => (
            <Link key={l.id} href={'/products/' + l.variant.product.slug}>
              {l.title} × {l.qty} · {money(l.price * l.qty)}
            </Link>
          ))}
          <ol className="row">
            {p.events.map((e) => (
              <li key={e.id}>
                ✓ {e.status} · {e.createdAt.toLocaleDateString('en-IN')}
              </li>
            ))}
          </ol>
          {p.tracking && <p>Tracking · {p.tracking}</p>}
          {p.refund ? (
            <strong>Refund · {p.refund.status}</strong>
          ) : (
            (canCancel(p.status) || canReturn(p.status, p.delivered, policy?.days || 0)) && (
              <Form
                op="refund"
                label={canCancel(p.status) ? 'Cancel shipment & request refund' : 'Request return'}
                values={{ id: p.id }}
              >
                <label>
                  Reason
                  <input required name="reason" minLength={3} maxLength={300} />
                </label>
              </Form>
            )
          )}
        </article>
      ))}
    </div>
  )
}
