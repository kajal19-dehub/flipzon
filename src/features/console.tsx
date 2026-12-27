import { db, money, reportableOrders, paymentLabel } from '@/lib/db'
import { Actor, Input, allow } from './auth'
import { Form } from '@/components/form'
import { Coupons } from './studio'
import { Pages } from './shop'
import Link from 'next/link'
function Action({ id, action, extra = {} }: { id: string; action: string; extra?: Input }) {
  return <Form op="admin" label={action} values={{ id, action, ...extra }} />
}
export async function Console({ u, sub = 'overview', q }: { u: Actor; sub?: string; q: Input }) {
  allow(u, 'admin')
  const page = {
    skip: Math.max(0, Number(q.page || 1) - 1) * 12,
    take: 12,
    orderBy: { createdAt: 'desc' as const },
  }
  const buttons = (total: number) => <Pages q={q} total={total} />
  if (sub === 'support') {
    const where = { resolved: q.status === 'resolved' }
    const [requests, total] = await Promise.all([
      db.supportRequest.findMany({ ...page, where }),
      db.supportRequest.count({ where }),
    ])
    return (
      <>
        <h1>Support inbox</h1>
        <div className="row">
          <Link href="/admin/support" aria-current={!where.resolved ? 'page' : undefined}>
            Open requests
          </Link>
          <Link
            href="/admin/support?status=resolved"
            aria-current={where.resolved ? 'page' : undefined}
          >
            Resolved requests
          </Link>
        </div>
        {!requests.length && <p>No {where.resolved ? 'resolved' : 'open'} requests.</p>}
        {requests.map((r) => (
          <article className="box stack" key={r.id}>
            <div className="between">
              <h2>{r.topic}</h2>
              <small>{r.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</small>
            </div>
            <small>Reference {r.id}</small>
            <div>
              {r.name} ·{' '}
              <a
                href={
                  'mailto:' + r.email + '?subject=' + encodeURIComponent('Flipzon support ' + r.id)
                }
              >
                {r.email}
              </a>
            </div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
            {!r.resolved && (
              <Form
                op="admin"
                values={{ action: 'resolve-support', id: r.id }}
                label="Mark resolved"
              />
            )}
          </article>
        ))}
        {buttons(total)}
      </>
    )
  }
  if (sub === 'settings') {
    const policy = await db.policy.findUnique({ where: { id: 'main' } })
    return (
      <>
        <h1>Marketplace settings</h1>
        <div className="box stack">
          <p>Enter amounts in paise and rates in basis points. 100 basis points equal 1%.</p>
          <Form op="admin" values={{ action: 'settings', id: 'main' }} label="Save settings">
            {(['shipping', 'fee', 'tax', 'days', 'settlement', 'banner'] as const).map((k, i) => (
              <label key={k}>
                {
                  [
                    'Shipping per order',
                    'Commission (basis points)',
                    'Tax (basis points)',
                    'Return days',
                    'Settlement policy',
                    'Storefront banner',
                  ][i]
                }
                <input name={k} defaultValue={policy?.[k] ?? ''} required={k !== 'banner'} />
              </label>
            ))}
          </Form>
        </div>
        <Coupons storeId={null} />
      </>
    )
  }
  if (sub === 'sellers')
    return (
      <>
        <h1>Seller applications</h1>
        {(await db.store.findMany(page)).map((s) => (
          <div key={s.id} className="box stack">
            <h3>
              {s.name} · {s.status}
            </h3>
            {s.phone} · {s.address} · {s.identifier}
            <Action id={s.id} action={s.status === 'approved' ? 'suspend' : 'approve'} />
          </div>
        ))}
        {buttons(await db.store.count())}
      </>
    )
  if (sub === 'users')
    return (
      <>
        <h1>Accounts</h1>
        {(
          await db.user.findMany({
            ...page,
            select: { id: true, name: true, role: true, email: true, disabled: true },
          })
        ).map((a) => (
          <div className="box between" key={a.id}>
            {a.name} · {a.role} · {a.email}
            {a.role !== 'admin' && <Action id={a.id} action={a.disabled ? 'enable' : 'disable'} />}
          </div>
        ))}
        {buttons(await db.user.count())}
      </>
    )
  if (sub === 'categories')
    return (
      <>
        <h1>Categories</h1>
        <Form op="admin" values={{ id: 'new', action: 'create-category' }} label="Create category">
          <input name="name" required aria-label="Category name" />
        </Form>
        {(await db.category.findMany()).map((c) => (
          <div key={c.id} className="box between">
            {c.name} · {c.active ? 'Visible' : 'Hidden'}
            <Form
              op="admin"
              values={{ action: 'category', id: c.id, active: String(!c.active) }}
              label={c.active ? 'Hide' : 'Show'}
            />
          </div>
        ))}
      </>
    )
  if (sub === 'products')
    return (
      <>
        <h1>Products & reviews</h1>
        {(await db.product.findMany({ ...page, include: { reviews: true } })).map((p) => (
          <div key={p.id} className="box stack">
            <h3>
              {p.title} · {p.status}
            </h3>
            <p>{p.description}</p>
            <Action id={p.id} action={p.blocked ? 'publish' : 'block'} />
            {p.reviews.map((r) => (
              <div className="between" key={r.id}>
                {r.body}
                <Action id={r.id} action={r.visible ? 'hide-review' : 'show-review'} />
              </div>
            ))}
          </div>
        ))}
        {buttons(await db.product.count())}
      </>
    )
  if (sub === 'orders')
    return (
      <>
        <h1>Orders & payments</h1>
        {(await db.purchase.findMany({ ...page, include: { parcels: true } })).map((o) => (
          <div className="box stack" key={o.id}>
            {o.id} · {paymentLabel(o.status)} · {money(o.total)}
            <p>{o.parcels.map((p) => p.status).join(' / ')}</p>
            {o.provider && <Action action="reconcile" id={o.id} />}
          </div>
        ))}
        {buttons(await db.purchase.count())}
      </>
    )
  if (sub === 'refunds')
    return (
      <>
        <h1>Returns & refunds</h1>
        {(
          await db.refund.findMany({
            ...page,
            include: { parcel: { include: { purchase: true } } },
          })
        ).map((r) => (
          <div key={r.id} className="box stack">
            {paymentLabel(r.parcel.purchase.status)} · {r.parcel.status} · {r.reason} ·{' '}
            {money(r.parcel.amount)}
            <p>Refund {r.status}</p>
            {['requested', 'pending'].includes(r.status) &&
              ['returned', 'cancelled'].includes(r.parcel.status) && (
                <Form
                  op="admin"
                  values={{ action: 'refund', id: r.id }}
                  label={
                    r.status === 'pending'
                      ? 'Reconcile refund'
                      : r.parcel.purchase.status === 'demo'
                        ? 'Simulate refund'
                        : 'Approve test refund'
                  }
                />
              )}
          </div>
        ))}
        {buttons(await db.refund.count())}
      </>
    )
  if (sub === 'audit')
    return (
      <>
        <h1>Audit log</h1>
        {(await db.audit.findMany(page)).map((a) => (
          <div className="box" key={a.id}>
            {a.createdAt.toISOString()} · {a.actor} · {a.action} · {a.resource}
          </div>
        ))}
        {buttons(await db.audit.count())}
      </>
    )
  const totals = await db.ledger.aggregate({
    where: { parcel: { purchase: reportableOrders } },
    _sum: { gross: true, deduction: true },
  })
  return (
    <>
      <h1>Operations</h1>
      <div className="fields">
        {Object.entries({
          Users: await db.user.count(),
          Orders: await db.purchase.count({ where: reportableOrders }),
          Products: await db.product.count(),
          Applications: await db.store.count({ where: { status: 'pending' } }),
          Refunds: await db.refund.count({
            where: { status: 'requested', parcel: { purchase: reportableOrders } },
          }),
          'Gross less refunds': money(totals._sum.gross || 0),
          'Net fees': money(totals._sum.deduction || 0),
          'Queued emails': await db.mail.count({ where: { state: 'queued' } }),
        }).map(([k, v]) => (
          <div className="box" key={k}>
            {k}
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <Link href="/admin/audit">Inspect audit log</Link>
    </>
  )
}
