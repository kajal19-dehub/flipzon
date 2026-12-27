import Link from 'next/link'
import { UserRound, Package, RotateCcw, Wallet, Store } from 'lucide-react'
import { db } from '@/lib/db'
import { Form } from '@/components/form'
import { ContactLink, Question, ReturnLink, SupportHeader } from '@/components/support'
import { emailConfigured } from '@/features/mail'
import { returnWindow } from '@/features/orders'
export const metadata = { title: 'Help centre · Flipzon' }

const groups = [
  ['Account', UserRound],
  ['Orders', Package],
  ['Returns', RotateCcw],
  ['Payments', Wallet],
  ['Selling', Store],
] as const
export default async function Help() {
  const policy = await db.policy.findUnique({ where: { id: 'main' } })
  return (
    <div className="support stack">
      <SupportHeader active="Help" title="How can we help?">
        Choose a topic to find answers and go straight to the right page.
      </SupportHeader>
      <div className="help-links">
        {groups.map(([title, Icon]) => (
          <a key={title} href={'#' + title} className="box">
            <Icon size={22} />
            {title}
          </a>
        ))}
      </div>
      <div id="Account" className="box support-questions">
        <h2>Managing your account</h2>
        <Question title="How do I create and verify my account?">
          Choose Buyer or Seller on <Link href="/signup">Create account</Link> and fill in your
          details.{' '}
          {emailConfigured()
            ? 'Look for two emails. One welcomes you to Flipzon and the other contains your verification link.'
            : 'Email delivery is temporarily unavailable.'}{' '}
          Open the verification link within 30 minutes. You can{' '}
          <Link href="/verify-email">request a fresh link</Link> if the old one expired.
        </Question>
        <Question title="How do I change or reset my password?">
          If you’re signed in with a password, use Change password in{' '}
          <Link href="/profile">your profile</Link>. If you can’t sign in,{' '}
          <Link href="/forgot-password">request a reset link</Link>. The link works once for 30
          minutes. Sign in again after changing your password.
        </Question>
        <Question title="What if I forgot my sign-in email?">
          Enter a previously verified alternate email on{' '}
          <Link href="/forgot-email">Recover your sign-in</Link>. Without one,{' '}
          <Link href="/contact">contact support</Link> from your registered inbox and reference an
          order number. Support must verify ownership. SMS recovery is unavailable.
        </Question>
        <Question title="How do I add a recovery email or sign out?">
          For a password account, add a different email under Recovery email in{' '}
          <Link href="/profile">Profile</Link> and open the verification link. Sign out is available
          on the same page.
        </Question>
        <Question title="How can I update my delivery address?">
          In <Link href="/addresses">Addresses</Link>, add the new address with a 6-digit PIN code
          and remove old entries. Choose the correct address at checkout. Saved address changes
          won’t update an existing order.
        </Question>
      </div>
      <div id="Orders" className="box support-questions">
        <h2>Orders & delivery</h2>
        <Question title="Where is my order?">
          Open <Link href="/orders">Orders</Link> and select a purchase. Each seller’s shipment
          shows its own timeline and tracking reference once available.
        </Question>
        <Question title="Why is my order split into shipments?">
          Products from different sellers ship separately. You can track, cancel or return each
          shipment independently.
        </Question>
        <Question title="How do I download my receipt?">
          Select a confirmed purchase in <Link href="/orders">Orders</Link> and choose Download
          receipt. A receipt is a summary of the purchase and isn’t a tax invoice.
        </Question>
      </div>
      <div id="Returns" className="box support-questions">
        <h2>Returns & cancellations</h2>
        <Question title="What is Flipzon’s return policy?">
          {returnWindow(policy?.days)} Requests cover all products in the selected seller shipment.
          Read the <Link href="/returns">return policy and FAQs</Link> for details.
        </Question>
        <Question title="How do I return an item or check my refund?">
          Find your shipment under <Link href="/returns/purchases">Purchased products</Link>. Select
          Request return, describe the issue and submit. You can track the request and refund there.
          The seller must confirm the return before refund approval.
        </Question>
        <Question title="Can I cancel my order?">
          Yes, while the shipment is placed or packed. Open <Link href="/orders">Orders</Link>,
          enter a reason and select Cancel shipment. Shipped items must be delivered before a return
          can start.
        </Question>
        <div className="support-action">
          <ReturnLink />
        </div>
      </div>
      <div id="Payments" className="box support-questions">
        <h2>Payments & offers</h2>
        <Question title="Can I buy without an account?">
          Yes. Choose Buy now in your <Link href="/cart">cart</Link>, then enter your email and
          delivery details. Keep your browser cookies to access{' '}
          <Link href="/orders">guest orders</Link>, receipts and returns on this device. Guest
          purchases stay separate from account orders.
        </Question>
        <Question title="My payment is pending. What should I do?">
          Open the pending purchase in <Link href="/orders">Orders</Link> and choose Resume payment
          to check the latest status. If you see a debit, check the payment status or contact
          support before retrying.
        </Question>
        <Question title="Why isn’t my coupon working?">
          Check the code, expiration, eligible seller and minimum spend. Enter it in your{' '}
          <Link href="/cart">cart</Link> and choose Apply. The order summary shows the discount
          before payment.
        </Question>
        <Question title="How long is stock reserved?">
          Starting checkout reserves the items for 15 minutes. If your reservation expires, check
          availability and totals in your cart again.
        </Question>
      </div>
      <div id="Selling" className="box support-questions">
        <h2>Selling on Flipzon</h2>
        <Question title="How do I open a store?">
          Start at <Link href="/sell">Become a seller</Link>, verify your seller account and submit
          your store details. You can save drafts while awaiting approval.
        </Question>
        <Question title="Where can I manage listings and orders?">
          Use <Link href="/seller/products">Products</Link> to edit listings,{' '}
          <Link href="/seller/inventory">Inventory</Link> for stock and{' '}
          <Link href="/seller/orders">Seller orders</Link> for packing and shipping.
        </Question>
      </div>
      <ContactLink />
      <section className="box stack" id="Terms" aria-labelledby="Privacy">
        <h2 id="Privacy">Terms & Privacy</h2>
        <p>
          Use only accounts you own and accurate listings. Seller publication requires approval.
        </p>
        <p>
          Account, shipping, order and security records support fulfilment and account protection.
          Flipzon stores the contact details and messages you submit for support staff to handle
          your request. Configured providers process mail, uploads and payments. Savia may send
          questions to OpenAI. Avoid personal information. Delete conversations from the assistant.
        </p>
      </section>
      <div className="box stack">
        <h2 id="Newsletter">Newsletter</h2>
        <Form op="newsletter" label="Subscribe">
          <label>
            Opt in to Flipzon news
            <input type="email" required name="email" />
          </label>
        </Form>
      </div>
    </div>
  )
}
