import Link from 'next/link'
import { Clock3, PackageOpen, ClipboardCheck } from 'lucide-react'
import { ContactLink, Question, ReturnLink, SupportHeader } from '@/components/support'
import { db } from '@/lib/db'
import { returnWindow } from '@/features/orders'

export const metadata = { title: 'Returns & refunds · Flipzon' }
export default async function Returns() {
  const policy = await db.policy.findUnique({ where: { id: 'main' } })
  const window = returnWindow(policy?.days)
  return (
    <div className="support stack">
      <SupportHeader active="Returns" title="Returns & refunds">
        Check your return window, choose a purchase and follow your request.
      </SupportHeader>
      <div className="box policy-banner between">
        <div className="stack">
          <span className="label">
            <Clock3 size={17} />
            Return policy
          </span>
          <h2>{window}</h2>
          <p>
            Returns cover a seller’s entire shipment. Check the products listed together before
            submitting your request.
          </p>
        </div>
        <ReturnLink />
      </div>
      <div className="return-steps">
        <div>
          <PackageOpen />
          <h3>Choose your purchase</h3>
          <p>
            Use your buyer account or the browser you used for guest checkout to see your shipments.
          </p>
        </div>
        <div>
          <ClipboardCheck />
          <h3>Explain the issue</h3>
          <p>
            Open an eligible shipment, enter a reason and submit once. Keep the product, packaging
            and accessories together.
          </p>
        </div>
        <div>
          <Clock3 />
          <h3>Follow your refund</h3>
          <p>
            The seller confirms the return. Flipzon then reviews the refund. You can check both
            updates in your purchases.
          </p>
        </div>
      </div>
      <div className="box support-questions">
        <h2>Common return questions</h2>
        <Question title="When does the return window start?">
          {window} The deadline is calculated from the recorded delivery time and shown in Indian
          Standard Time on <Link href="/returns/purchases">your purchases</Link>.
        </Question>
        <Question title="Can I return just one item from an order?">
          Each seller’s shipment has a separate return request. If several products are listed in
          the same shipment, requesting a return covers all of them.{' '}
          <Link href="/contact">Contact support</Link> before submitting if you only want to return
          one.
        </Question>
        <Question title="Can I cancel before delivery?">
          Open <Link href="/orders">Orders</Link> to cancel a placed or packed shipment. Once it has
          shipped, wait for delivery to check return eligibility.
        </Question>
        <Question title="What if my item is damaged, wrong or incomplete?">
          Keep the packaging and take photos of the issue. Describe it in your return reason. If
          anything is missing or you need return instructions,{' '}
          <Link href="/contact">contact Flipzon</Link> with your order reference.
        </Question>
        <Question title="How do I send the product back?">
          After requesting a return, contact support with your order reference for handover
          instructions. Submitting a request does not book a courier or schedule pickup.
        </Question>
        <Question title="How much will I get back and when?">
          The amount shown for the shipment includes its discounts, shipping and tax adjustments.
          Refunds require approval. Timing depends on payment processing. Check the status in{' '}
          <Link href="/returns/purchases">your purchases</Link>.
        </Question>
        <Question title="Why can’t I see a return button?">
          Only delivered shipments within the return window qualify. A request may already exist, or
          you may be using a different account. Check your shipment status and contact support if it
          looks wrong.
        </Question>
      </div>
      <ContactLink />
    </div>
  )
}
