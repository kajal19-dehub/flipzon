import { cache } from 'react'
import { notFound } from 'next/navigation'
import type { Owner } from './guest'
import { CreditCard, MapPin } from 'lucide-react'
import Link from 'next/link'
import { db, money } from '@/lib/db'
import { Form } from '@/components/form'
import { PendingPayment } from '@/components/pending-payment'
import { Pay } from '@/components/pay'
import { CTA } from '@/components/ui'
import { paymentMode } from './payments'
import { randomUUID } from 'crypto'
import type { Address } from '@prisma/client'
// Keep the server clock stable for this render, independent of the device clock.
const requestTime = cache(() => Date.now())
export function reservationTime(expires: Date) {
  return Math.max(0, expires.getTime() - requestTime())
}
export function Checkout({
  addresses,
  total,
  code,
  guest,
}: {
  addresses: Address[]
  total: number
  code: string
  guest: boolean
}) {
  const mode = paymentMode()
  return (
    <section className="box stack checkout-details">
      <h2>
        <CreditCard size={22} /> Payment options
      </h2>
      <div className="payment-options">
        <strong>Razorpay {mode === 'test' ? '· Test mode' : '· Unavailable'}</strong>
        {mode === 'test' && (
          <p>Choose from UPI, cards, netbanking, wallets and other enabled methods in Razorpay.</p>
        )}
      </div>
      {mode === 'disabled' ? (
        <p role="alert">
          Online payments are currently unavailable. Your items will stay in your cart.
        </p>
      ) : (
        <>
          {mode === 'demo' && (
            <p>
              <strong>Test checkout</strong> · No money will be charged.
            </p>
          )}
          <Form
            op="checkout"
            values={{ attempt: randomUUID(), expected: String(total), code }}
            label={
              (mode === 'demo' ? 'Continue to test payment' : 'Continue to Razorpay') +
              ' · ' +
              money(total)
            }
          >
            <div className="between">
              <h2>
                <MapPin size={21} /> Delivery
              </h2>
              {!guest && <Link href="/addresses">Manage addresses</Link>}
            </div>
            {guest && (
              <label>
                Email for order updates
                <input required type="email" name="email" autoComplete="email" maxLength={254} />
              </label>
            )}
            {addresses.length ? (
              <label>
                Deliver to
                <select name="address">
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.street}, {a.city}, {a.state} {a.pin}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <div className="fields">
                  <label>
                    Full name
                    <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
                  </label>
                  <label>
                    Mobile number
                    <input
                      name="phone"
                      required
                      type="tel"
                      autoComplete="tel-national"
                      inputMode="numeric"
                      pattern="[6-9][0-9]{9}"
                      title="10-digit mobile number"
                      maxLength={10}
                    />
                  </label>
                </div>
                <label>
                  Street address
                  <input
                    name="street"
                    required
                    minLength={5}
                    maxLength={180}
                    autoComplete="street-address"
                  />
                </label>
                <div className="fields">
                  <label>
                    City
                    <input
                      name="city"
                      required
                      minLength={2}
                      maxLength={60}
                      autoComplete="address-level2"
                    />
                  </label>
                  <label>
                    State
                    <input
                      name="state"
                      required
                      minLength={2}
                      maxLength={60}
                      autoComplete="address-level1"
                    />
                  </label>
                </div>
                <label>
                  PIN code
                  <input
                    name="pin"
                    required
                    inputMode="numeric"
                    pattern="[1-9][0-9]{5}"
                    title="6-digit PIN code"
                    maxLength={6}
                    autoComplete="postal-code"
                  />
                </label>
              </>
            )}
            <small>
              Continuing reserves your items for 15 minutes.
              {guest && ' Use this browser to view guest orders and receipts.'}
            </small>
          </Form>
        </>
      )}
    </section>
  )
}
export async function PaymentPage({ owner, id }: { owner: Owner; id: string }) {
  const o = id && (await db.purchase.findFirst({ where: { ...owner, id } }))
  if (!o) notFound()
  const mode = paymentMode(),
    values = { id }
  return (
    <div className="box stack narrow">
      <h1>
        {o.status === 'demo'
          ? 'Test order placed'
          : o.status === 'paid'
            ? 'Test payment confirmed'
            : 'Payment · ' + o.status}
      </h1>
      <h2>{money(o.total)}</h2>
      {o.status === 'expired' && !o.provider && (
        <>
          <p role="alert">
            Razorpay checkout did not start. No payment was taken. Your items are still in the cart.
          </p>
          <CTA href="/cart">Return to cart</CTA>
        </>
      )}
      {(o.status === 'cancelled' || (o.status === 'expired' && o.provider)) && (
        <CTA href="/cart">Return to cart</CTA>
      )}
      {o.status === 'pending' && (
        <>
          <p>
            Reserved until {o.expires.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. No
            payment confirmed.
          </p>
          <PendingPayment id={id} remaining={reservationTime(o.expires)} backToCart>
            {mode === 'disabled' || (mode === 'demo' && o.provider) ? (
              <p>Payments unavailable. Check your order status later.</p>
            ) : mode === 'demo' ? (
              <Form op="pay-demo" values={values} label="Simulate order · no money charged" />
            ) : o.provider ? (
              <>
                <Pay id={id} order={o.provider} keyId={process.env.RAZORPAY_KEY_ID || ''} />
                <Form op="reconcile" values={values} label="Check payment status" />
              </>
            ) : (
              <Form op="retry" values={values} label="Retry payment setup" />
            )}
          </PendingPayment>
        </>
      )}
      <CTA href={'/orders/' + id}>Order details</CTA>
    </div>
  )
}
