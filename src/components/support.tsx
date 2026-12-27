import Link from 'next/link'
import { ChevronDown, ArrowRight, Headphones, PackageCheck, Undo2, Mail } from 'lucide-react'
import type { ReactNode } from 'react'
import './support.css'

export function SupportHeader({
  active,
  title,
  children,
}: {
  active: 'Help' | 'Contact' | 'Returns'
  title: string
  children: ReactNode
}) {
  return (
    <div className="support-intro">
      <div className="support-tabs row" role="navigation" aria-label="Customer support">
        {(
          [
            ['Help', '/help', Headphones],
            ['Returns', '/returns', Undo2],
            ['Contact', '/contact', Mail],
          ] as const
        ).map(([name, href, Icon]) => (
          <Link key={name} aria-current={name === active ? 'page' : undefined} href={href}>
            <Icon size={17} />
            {name}
          </Link>
        ))}
      </div>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  )
}
export function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="question">
      <summary>
        {title}
        <ChevronDown size={19} />
      </summary>
      <div>{children}</div>
    </details>
  )
}
export function ReturnLink() {
  return (
    <Link className="btn" href="/returns/purchases">
      <PackageCheck size={18} />
      Return a purchase
      <ArrowRight size={17} />
    </Link>
  )
}
export function ContactLink() {
  return (
    <div className="box between support-bottom">
      <div>
        <h2>Still need help?</h2>
        <p>Send a question to the Flipzon team.</p>
      </div>
      <Link className="btn" href="/contact">
        Contact Flipzon <ArrowRight size={17} />
      </Link>
    </div>
  )
}
