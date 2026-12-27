import Link from 'next/link'
import { Mail, ArrowUpRight, PenLine } from 'lucide-react'
import { SupportHeader } from '@/components/support'
import { Form } from '@/components/form'
import { creator, supportEmail, topics } from '@/features/support'
import { current } from '@/lib/session'
export const metadata = { title: 'Contact Flipzon' }
export default async function Contact() {
  const user = await current()
  return (
    <div className="support stack">
      <SupportHeader active="Contact" title="Contact Flipzon">
        Ask about an order, get help with your account or share an idea with the creator.
      </SupportHeader>
      <div className="support-grid">
        <aside className="stack">
          <div className="box creator-card stack">
            <div className="initials" aria-hidden="true">
              KD
            </div>
            <div>
              <span className="label">
                <PenLine size={16} />
                Creator of Flipzon
              </span>
              <h2>{creator}</h2>
            </div>
            <div>
              <p>Flipzon support</p>
              <a className="email-link" href={'mailto:' + supportEmail}>
                <Mail size={18} />
                {supportEmail}
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
          <div className="box stack">
            <h3>Looking for a quick answer?</h3>
            <Link href="/help">Browse common questions →</Link>
            <Link href="/returns/purchases">Start or track a return →</Link>
          </div>
        </aside>
        <div className="box stack">
          <h2>Send a message</h2>
          <Form op="contact" label="Send message">
            <div className="fields">
              <label>
                Your name
                <input
                  required
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  defaultValue={user?.name}
                />
              </label>
              <label>
                Reply email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  defaultValue={user?.email}
                />
              </label>
            </div>
            <label>
              What do you need help with?
              <select required name="topic" defaultValue="">
                <option disabled value="">
                  Choose a topic
                </option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Message
              <textarea
                name="message"
                required
                minLength={10}
                maxLength={2000}
                rows={5}
                placeholder="Describe the issue and include your order reference if relevant."
              />
            </label>
            <p>
              Support staff can read your message and reply by email. Leave out passwords, OTPs and
              payment details.
            </p>
          </Form>
        </div>
      </div>
    </div>
  )
}
