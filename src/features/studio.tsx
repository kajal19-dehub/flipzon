import { db, money, paymentLabel } from '@/lib/db'
import { Actor, Input, storeOf } from './auth'
import { metrics, nextStep, range } from './seller'
import { Form } from '@/components/form'
import { Pages } from './shop'
import { Revenue } from '@/components/revenue'
import { notFound } from 'next/navigation'
import Link from 'next/link'
export async function Coupons({ storeId }: { storeId: string | null }) {
  const coupons = await db.coupon.findMany({ where: { storeId, active: true } })
  return (
    <div className="box stack">
      <h2>Coupons</h2>
      <Form op="coupon" label="Create coupon">
        <div className="fields">
          {['code', 'percent', 'minimum', 'expires'].map((k) => (
            <label key={k}>
              {k}
              {k === 'minimum' ? ' ₹' : ''}
              <input
                required
                name={k}
                type={k === 'expires' ? 'date' : k === 'code' ? 'text' : 'number'}
              />
            </label>
          ))}
        </div>
      </Form>
      {coupons.map((c) => (
        <div className="between" key={c.id}>
          {c.code} · {c.percent}% over {money(c.minimum)} · {c.expires.toLocaleDateString('en-IN')}
          <Form op="stop-coupon" label="Disable" values={{ id: c.id }} />
        </div>
      ))}
    </div>
  )
}
export async function Studio({ u, sub, id, q }: { u: Actor; sub: string; id?: string; q: Input }) {
  const store = storeOf(u),
    storeId = store.id,
    skip = Math.max(0, Number(q.page || 1) - 1) * 12
  if (sub === 'coupons') return <Coupons storeId={storeId} />
  if (sub === 'notifications') {
    const items = await db.mail.findMany({
      where: { recipient: u.email },
      select: { id: true, subject: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    })
    return (
      <>
        <h1>Notifications</h1>
        {items.map((m) => (
          <div className="box" key={m.id}>
            {m.subject} · {m.createdAt.toLocaleString('en-IN')}
          </div>
        ))}
      </>
    )
  }
  if (sub === 'inventory') {
    const where = {
      product: { storeId },
      active: true,
      stock: q.low ? { lte: db.variant.fields.low } : undefined,
    }
    const items = await db.variant.findMany({
      where,
      skip,
      take: 12,
      include: { product: true },
      orderBy: { stock: 'asc' },
    })
    return (
      <>
        <h1>Inventory</h1>
        <Link href={q.low ? '/seller/inventory' : '?low=1'}>
          {q.low ? 'All stock' : 'Low stock only'}
        </Link>
        {items.map((v) => (
          <div className="box between" key={v.id}>
            <div>
              <h3>{v.product.title}</h3>
              {v.sku} · {v.stock} in stock {v.stock <= v.low ? '· Low stock' : ''}
            </div>
            <Form compact op="stock" label="Adjust" values={{ id: v.id }}>
              <input
                style={{ width: 90 }}
                name="change"
                type="number"
                aria-label="Stock change"
                required
                placeholder="+ / −"
              />
            </Form>
          </div>
        ))}
        <Pages q={q} total={await db.variant.count({ where })} />
      </>
    )
  }
  if (['orders', 'returns'].includes(sub)) {
    const where = {
      id,
      storeId,
      status:
        sub === 'returns'
          ? { in: ['return requested', 'returned', 'refunded', 'cancelled'] }
          : q.status || undefined,
      createdAt: q.from ? range(q) : undefined,
      purchase: { status: { in: ['demo', 'paid'] } },
    }
    const parts = await db.parcel.findMany({
      where,
      include: {
        lines: true,
        refund: true,
        purchase: { select: { destination: true, status: true } },
      },
      skip,
      take: 12,
      orderBy: { createdAt: 'desc' },
    })
    if (id && !parts.length) notFound()
    return (
      <>
        <h1 className="capitalize">{sub}</h1>
        <form className="row">
          <label>
            Since
            <input name="from" type="date" defaultValue={q.from} />
          </label>
          {sub === 'orders' && (
            <label>
              Status
              <select name="status" defaultValue={q.status}>
                <option value="">All</option>
                {Object.keys(nextStep)
                  .concat(['delivered', 'cancelled', 'refunded'])
                  .map((v) => (
                    <option key={v}>{v}</option>
                  ))}
              </select>
            </label>
          )}
          <button type="submit">Filter</button>
        </form>
        {!parts.length && <p>No matching shipments.</p>}
        {parts.map((p) => (
          <div className="box stack" key={p.id}>
            <Link href={'/seller/orders/' + p.id}>
              {p.id} · {p.status}
            </Link>
            <strong>
              {money(p.amount)} · {paymentLabel(p.purchase.status)}
            </strong>
            {p.lines.map((l) => (
              <p key={l.id}>
                {l.qty} × {l.title} · {l.sku}
              </p>
            ))}
            {id && nextStep[p.status] && <p>Ship to {p.purchase.destination}</p>}
            {p.refund && (
              <p>
                {p.refund.reason} · Refund {p.refund.status}
              </p>
            )}
            {nextStep[p.status] && (
              <Form
                op="fulfill"
                values={{ id: p.id, next: nextStep[p.status] }}
                label={'Mark ' + nextStep[p.status]}
              >
                {p.status === 'packed' && (
                  <label>
                    Tracking reference
                    <input name="tracking" required />
                  </label>
                )}
              </Form>
            )}
          </div>
        ))}
        <Pages q={q} total={await db.parcel.count({ where })} />
      </>
    )
  }
  const m = await metrics(u, q)
  return (
    <>
      <span className="label">{store.status}</span>
      <h1>{store.name}</h1>
      <div className="row">
        {[7, 30, 90].map((n) => (
          <Link className="pill" key={n} href={'?days=' + n}>
            {n} days
          </Link>
        ))}
      </div>
      <div className="fields">
        {Object.entries({
          'Gross incl. shipping & tax': money(m.gross),
          Deductions: money(m.fees),
          Refunds: money(m.refunds),
          'Estimated net': money(m.net),
          Orders: m.orders,
          'Published listings': m.active,
        }).map(([k, v]) => (
          <div className="box" key={k}>
            <p>{k}</p>
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <div className="box stack">
        <h3>Net movement · ₹</h3>
        {m.chart.length ? <Revenue data={m.chart} /> : <p>No ledger entries in this period.</p>}
        <p>Delivered estimate {money(m.eligible)} · Manual settlement pending. No payout sent.</p>
      </div>
      <div className="box stack">
        <h3>Order status</h3>
        {m.statuses.map(([s, n]) => (
          <p key={s}>
            {s} · {n}
          </p>
        ))}
        <h3>Top products by units ordered</h3>
        {m.top.map(([s, n]) => (
          <p key={s}>
            {s} · {n}
          </p>
        ))}
      </div>
      <div className="box stack">
        <h3>Low stock · {m.low.length}</h3>
        {m.low.map((v) => (
          <Link key={v.sku} href="/seller/inventory?low=1">
            {v.sku} · {v.stock} left
          </Link>
        ))}
      </div>
    </>
  )
}
