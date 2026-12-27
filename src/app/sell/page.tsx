import { MotionHero } from '@/components/motion'
import { db } from '@/lib/db'
import { CTA } from '@/components/ui'
export default async function Sell() {
  const p = await db.policy.findUnique({ where: { id: 'main' } })
  return (
    <>
      <MotionHero seller />
      <section className="box stack">
        <h2>From first listing to fulfilment</h2>
        <p>1. Verify your email and apply with your store details.</p>
        <p>2. Draft listings and publish after approval.</p>
        <p>3. Pack orders, track inventory and review your earnings.</p>
        <details>
          <summary>What does it cost?</summary>
          {p ? (
            <>
              The commission is {p.fee / 100}%. Settlement policy is {p.settlement}.
            </>
          ) : (
            'Contact Flipzon for the current commission and settlement policy.'
          )}{' '}
          Payouts are processed manually.
        </details>
        <details>
          <summary>Can I edit products before approval?</summary>You can save drafts while your
          store is under review.
        </details>
        <CTA href="/login?intent=seller">Seller sign in</CTA>
      </section>
    </>
  )
}
