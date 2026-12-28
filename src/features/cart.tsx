import Link from 'next/link'
import { ArrowRight, ShoppingBag, Tag } from 'lucide-react'
import { db, money, Problem } from '@/lib/db'
import { PhotoView } from '@/components/gallery'
import { CTA } from '@/components/ui'
import { Form } from '@/components/form'
import { CartControls } from '@/components/cart-controls'
import { guestLines, type Owner } from './guest'
import { cartRows, priceCart } from './shopping'
import { PendingPayment } from '@/components/pending-payment'
import { Checkout, reservationTime } from './checkout'

export async function Cart({
  owner,
  checkout,
  code,
}: {
  owner: Owner | null
  checkout: boolean
  code: string
}) {
  const userId = owner && 'userId' in owner ? owner.userId : null
  const source = userId ?? (await guestLines())
  const [rows, pending, addresses] = await Promise.all([
    cartRows(db, source),
    owner &&
      db.purchase.findFirst({
        where: { ...owner, status: 'pending' },
        select: { id: true, total: true, expires: true },
      }),
    checkout && userId ? db.address.findMany({ where: { userId } }) : [],
  ])
  const missing =
    typeof source === 'string'
      ? []
      : source.filter((item) => !rows.some((r) => r.variantId === item.id))
  const cartUrl = '/cart' + (code ? '?code=' + encodeURIComponent(code) : '')
  const totals = missing.length
    ? null
    : rows.length
      ? await priceCart(db, rows, code).catch((e) => {
          if (e instanceof Problem) return e.message
          throw e
        })
      : null
  const count = rows.reduce((n, r) => n + r.qty, 0)
  return (
    <div className="stack cart-page">
      <div className="between">
        <h1>{checkout ? 'Checkout' : 'Your cart'}</h1>
        <Link href={checkout ? cartUrl : '/products'}>
          {checkout ? 'Edit cart' : 'Keep shopping'} →
        </Link>
      </div>
      {pending && (
        <div className="box between">
          <strong>Payment pending · {money(pending.total)}</strong>
          <PendingPayment
            key={pending.id}
            id={pending.id}
            remaining={reservationTime(pending.expires)}
          >
            <CTA href={'/checkout/pay?id=' + pending.id}>Resume payment</CTA>
          </PendingPayment>
        </div>
      )}
      {missing.map((item) => (
        <div className="box between" key={item.id}>
          <p>A product is no longer available. Remove it to continue.</p>
          <Form
            op="remove"
            values={{ variantId: item.id, kind: 'cart' }}
            label="Remove unavailable item"
          />
        </div>
      ))}
      {!rows.length ? (
        <section className="box stack cart-empty">
          <ShoppingBag size={42} strokeWidth={1.4} />
          <h2>Your cart is empty</h2>
          <CTA href="/products">Explore products</CTA>
          {owner && !userId && <Link href="/orders">View guest orders</Link>}
        </section>
      ) : (
        <div className="cart-layout">
          <div className="stack">
            {checkout && totals && typeof totals !== 'string' && !pending && (
              <Checkout addresses={addresses} total={totals.total} code={code} guest={!userId} />
            )}
            {rows.map(({ variant: v, qty }) => {
              const p = v.product
              const photo = p.photos.find((photo) => photo.color === v.color) ?? p.photos[0]
              return (
                <article className="cart-item box" key={v.id}>
                  <Link className="cart-product" href={'/products/' + p.slug}>
                    <span className="cart-thumb">
                      {photo ? (
                        <PhotoView p={photo} eager />
                      ) : (
                        <ShoppingBag aria-label="No photo available" />
                      )}
                    </span>
                    <span className="cart-description">
                      <strong>{p.title}</strong>
                      <small>
                        {v.color} · {v.size}
                      </small>
                      <span>
                        {money(v.price)} × {qty}
                      </span>
                    </span>
                  </Link>
                  <div className="cart-amount">
                    <small>Item total</small>
                    <strong>{money(v.price * qty)}</strong>
                  </div>
                  {!checkout && <CartControls id={v.id} qty={qty} stock={v.stock} />}
                </article>
              )
            })}
          </div>
          <aside className="box stack cart-summary">
            <h2>Order summary</h2>
            {!checkout && (
              <form className="cart-coupon">
                <label>
                  <Tag size={17} />
                  <input
                    name="code"
                    maxLength={60}
                    aria-label="Coupon code"
                    placeholder="Coupon code"
                    defaultValue={code}
                  />
                </label>
                <button type="submit">Apply</button>
              </form>
            )}
            {code && (
              <div className="between">
                <span>Coupon · {code}</span>
                <Link href={checkout ? '/checkout' : '/cart'}>Clear</Link>
              </div>
            )}
            {typeof totals === 'string' ? (
              <p role="alert">{totals}</p>
            ) : (
              totals && (
                <>
                  <dl className="stack">
                    <div className="between">
                      <dt>
                        Subtotal ({count} {count === 1 ? 'item' : 'items'})
                      </dt>
                      <dd>{money(totals.subtotal)}</dd>
                    </div>
                    {!!totals.discount && (
                      <div className="between ok">
                        <dt>Discount</dt>
                        <dd>−{money(totals.discount)}</dd>
                      </div>
                    )}
                    <div className="between">
                      <dt>Shipping</dt>
                      <dd>{totals.shipping ? money(totals.shipping) : 'Free'}</dd>
                    </div>
                    <div className="between">
                      <dt>Tax</dt>
                      <dd>{money(totals.tax)}</dd>
                    </div>
                    <div className="between cart-total">
                      <dt>Total</dt>
                      <dd>{money(totals.total)}</dd>
                    </div>
                  </dl>
                  {!checkout && !pending && (
                    <CTA href={'/checkout' + (code ? '?code=' + encodeURIComponent(code) : '')}>
                      Buy now <ArrowRight size={18} />
                    </CTA>
                  )}
                </>
              )
            )}
            {owner && !userId && <Link href="/orders">View guest orders</Link>}
          </aside>
        </div>
      )}
    </div>
  )
}
