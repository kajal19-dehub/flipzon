import Link from 'next/link'
import { adminNav, sellerNav } from '@/lib/shared'
export function Portal({ role, children }: { role: string; children: React.ReactNode }) {
  const admin = role === 'admin'
  return (
    <div className="portal">
      <aside className="box">
        <h3>{admin ? 'Operations' : 'Seller studio'}</h3>
        <div>
          {(admin ? adminNav : sellerNav).map((n) => (
            <Link key={n} href={n === 'Overview' ? '/admin' : '/' + role + '/' + n.toLowerCase()}>
              {n}
            </Link>
          ))}
          <Link href="/profile">Account</Link>
        </div>
      </aside>
      <div className="stack">{children}</div>
    </div>
  )
}
