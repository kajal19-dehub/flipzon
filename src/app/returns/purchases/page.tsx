import Link from 'next/link'
import { redirect } from 'next/navigation'
import { db, money } from '@/lib/db'
import { guestOwner } from '@/features/guest'
import { current, pendingAccount } from '@/lib/session'
import { canCancel, canReturn, returnDeadline, returnWindow } from '@/features/orders'
import { PhotoView } from '@/components/gallery'
import { Form } from '@/components/form'
import { SupportHeader, ContactLink } from '@/components/support'

export const metadata = { title: 'Purchased products · Flipzon' }
const date = (time: Date) =>
  time.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }) + ' IST'
export default async function Purchases() {
  const user = await current()
  const owner = user ? { userId: user.id } : await guestOwner()
  if (!owner) redirect((await pendingAccount()) ? '/dashboard' : '/login?intent=returns')
  if (user && user.role !== 'buyer')
    return (
      <div className="box stack">
        <h1>Buyer account required</h1>
        <p>Sign in with the buyer account used at checkout to see your purchases.</p>
        <Link href="/profile">Go to your account →</Link>
      </div>
    )
  const [policy, shipments] = await Promise.all([
    db.policy.findUnique({ where: { id: 'main' } }),
    db.parcel.findMany({
      where: { purchase: { ...owner, status: { in: ['paid', 'demo'] } } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        purchaseId: true,
        status: true,
        delivered: true,
        amount: true,
        store: { select: { name: true } },
        refund: { select: { status: true } },
        lines: {
          select: {
            id: true,
            title: true,
            price: true,
            qty: true,
            variant: {
              select: {
                product: { select: { photos: { take: 1, orderBy: { position: 'asc' } } } },
              },
            },
          },
        },
      },
    }),
  ])
  const days = policy?.days ?? 0
  return (
    <div className="support stack">
      <SupportHeader active="Returns" title="Purchased products">
        {returnWindow(policy?.days)} Choose a shipment to request a return or check an existing
        request.
      </SupportHeader>
      <div className="between">
        <Link href="/returns">← Return policy & FAQs</Link>
        <Link href="/orders">All orders →</Link>
      </div>
      {!shipments.length && (
        <div className="box stack">
          <h2>No completed purchases yet</h2>
          <p>Once payment is confirmed, your shipments will appear here.</p>
          <Link className="btn" href="/products">
            Browse products
          </Link>
        </div>
      )}
      {shipments.map((p) => {
        const eligible = canReturn(p.status, p.delivered, days)
        return (
          <article className="box stack" key={p.id}>
            <div className="between">
              <div>
                <h2>{p.store.name}</h2>
                <Link href={'/orders/' + p.purchaseId}>Order {p.purchaseId} →</Link>
              </div>
              <span className="pill capitalize">{p.status}</span>
            </div>
            {p.lines.map((l) => {
              const photo = l.variant.product.photos[0]
              return (
                <div className="purchase-line" key={l.id}>
                  {photo && (
                    <div>
                      <PhotoView p={photo} />
                    </div>
                  )}
                  <div>
                    <h3>{l.title}</h3>
                    <p>
                      Quantity {l.qty} · {money(l.price * l.qty)}
                    </p>
                  </div>
                </div>
              )
            })}
            <strong>Shipment total {money(p.amount)}</strong>
            {p.delivered && <p>Delivered {date(p.delivered)}</p>}
            {p.refund ? (
              <p role="status">Refund status · {p.refund.status}</p>
            ) : eligible && p.delivered ? (
              <details className="question">
                <summary>Request return</summary>
                <div className="stack">
                  <p>
                    Submit before {date(returnDeadline(p.delivered, days))}. This returns all
                    products and quantities shown in this shipment.
                  </p>
                  <Form op="refund" values={{ id: p.id }} label="Submit return request">
                    <label>
                      Reason for return
                      <textarea
                        name="reason"
                        required
                        minLength={3}
                        maxLength={300}
                        rows={3}
                        placeholder="Describe the issue with your purchase."
                      />
                    </label>
                  </Form>
                </div>
              </details>
            ) : p.status === 'delivered' ? (
              <p>
                {days && p.delivered
                  ? 'Return window closed on ' + date(returnDeadline(p.delivered, days)) + '.'
                  : 'Returns are unavailable for this shipment.'}
              </p>
            ) : canCancel(p.status) ? (
              <Link href={'/orders/' + p.purchaseId}>View cancellation options →</Link>
            ) : (
              <p>Return eligibility is checked after delivery.</p>
            )}
          </article>
        )
      })}
      <ContactLink />
    </div>
  )
}
