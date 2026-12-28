import { Actions, Review } from '@/components/bag'
import { db, demo } from '@/lib/db'
import { current } from '@/lib/session'
import { money } from '@/lib/shared'
import { details, filters, Item, publicWhere } from './catalog'
import { Actor, Input, storeOf } from './auth'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Cover, Price, Gallery } from '@/components/gallery'
import { Form } from '@/components/form'
import { Editor } from '@/components/editor'
import { CTA } from '@/components/ui'
import { ArrowRight } from 'lucide-react'
export function Cards({ items }: { items: Item[] }) {
  return items.length ? (
    <div className="products">
      {items.map((p) => (
        <article className="box stack" key={p.id}>
          <Cover photos={p.photos} />
          <div>
            <small>
              {p.brand} · {p.rating ? '★ ' + p.rating / 10 : 'Unrated'}
            </small>
            <h3>
              <Link href={'/products/' + p.slug}>{p.title}</Link>
            </h3>
          </div>
          <Price v={p.variants[0]} />
          <Actions productId={p.id} id={p.variants[0].id} stock={p.variants[0].stock} />
        </article>
      ))}
    </div>
  ) : (
    <p>
      No matching items. <Link href="/products">Browse all</Link>
    </p>
  )
}
export async function Collections() {
  const [deals, trending, stores, brands, policy] = await Promise.all([
    db.product.findMany({
      where: filters({ deals: '1' }),
      include: details,
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    db.product.findMany({
      where: publicWhere,
      include: details,
      orderBy: { reviews: { _count: 'desc' } },
      take: 4,
    }),
    db.store.findMany({ where: { status: 'approved', owner: { disabled: false } }, take: 6 }),
    db.product.findMany({
      where: publicWhere,
      distinct: ['brand'],
      select: { brand: true },
      take: 10,
    }),
    db.policy.findUnique({ where: { id: 'main' } }),
  ])
  return (
    <>
      {policy?.banner && <section className="box">{policy.banner}</section>}
      {[deals, trending].map((items, i) => (
        <section key={i} className="collection stack">
          <div className="between">
            <h2>{i ? 'Trending now' : 'Featured deals'}</h2>
            <Link href={i ? '/products' : '/deals'}>
              View all <ArrowRight size={16} />
            </Link>
          </div>
          <Cards items={items} />
        </section>
      ))}
      <section className="pair">
        {[
          stores.map((s) => ({ label: s.name, url: 'store=' + s.id })),
          brands.map((b) => ({ label: b.brand, url: 'brand=' + encodeURIComponent(b.brand) })),
        ].map((set, i) => (
          <div className="box stack" key={i}>
            <h2>{i ? 'Explore brands' : 'Featured stores'}</h2>
            <div className="row">
              {set.map((x) => (
                <Link className="pill" key={x.url} href={'/products?' + x.url}>
                  {x.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </>
  )
}
export function Pages({ q, total }: { q: Input; total: number }) {
  return (
    <div className="row">
      {Array.from({ length: Math.ceil(total / 12) }, (_, i) => (
        <Link
          key={i}
          className="pill"
          aria-current={(q.page || '1') === String(i + 1)}
          href={'?' + new URLSearchParams({ ...q, page: String(i + 1) })}
        >
          {i + 1}
        </Link>
      ))}
    </div>
  )
}
export async function Catalog({ root, sub, q }: { root: string; sub?: string; q: Input }) {
  if (root === 'products' && sub) {
    const p = await db.product.findFirst({
      where: { ...publicWhere, slug: sub },
      include: { ...details, reviews: { where: { visible: true } } },
    })
    if (!p) notFound()
    const related = await db.product.findMany({
      where: { ...publicWhere, categoryId: p.categoryId, id: { not: p.id } },
      include: details,
      take: 4,
    })
    return (
      <>
        <section
          className={'pair details-view' + (p.id.startsWith('open-air-') ? ' fashion-detail' : '')}
        >
          <Gallery
            key={p.id}
            saveRecent={(await current())?.role === 'buyer'}
            photos={p.photos}
            variants={p.variants}
            heading={
              <>
                <span className="label">
                  {p.brand} / {p.category.name}
                </span>
                <h1>{p.title}</h1>
              </>
            }
          >
            <p>{p.description}</p>
            <h3>
              Sold by <Link href={'/products?store=' + p.storeId}>{p.store.name}</Link>
            </h3>
            <details className="spec-list">
              <summary>Product details</summary>
              {[
                'specs',
                'manufacturer',
                'dimensions',
                'weight',
                'shipping',
                'returns',
                'warranty',
              ].map((k) => (
                <p key={k}>
                  <strong>{k}</strong> · {String(p[k as keyof Item])}
                </p>
              ))}
            </details>
            <div className="row">
              {p.id.startsWith('open-air-') && <Link href="/size-guide">Size guide ↗</Link>}
              <Link href="/returns">Returns ↗</Link>
            </div>
            <Review productId={p.id} />
            <h2>Verified reviews</h2>
            {p.reviews.length
              ? p.reviews.map((r) => (
                  <p key={r.id}>
                    ★ {r.stars} · {r.body}
                  </p>
                ))
              : 'No reviews yet'}
          </Gallery>
        </section>
        <section className="stack">
          <h2>You may also like</h2>
          <Cards items={related} />
        </section>
      </>
    )
  }
  const query = {
    ...q,
    ...(root === 'categories' ? { category: sub } : {}),
    ...(root === 'deals' ? { deals: '1' } : {}),
  }
  const start = Math.max(0, Number(q.page || 1) - 1) * 12
  const where = filters(query)
  const byPrice = ['low', 'high'].includes(q.sort)
  const [items, options, total] = await Promise.all([
    db.product.findMany({
      where,
      include: { ...details, variants: { ...details.variants, where: where.variants?.some } },
      ...(byPrice ? {} : { skip: start, take: 12 }),
      orderBy: { createdAt: 'desc' },
    }),
    db.variant.findMany({
      where: { active: true, product: publicWhere },
      select: { size: true, color: true, product: { select: { brand: true, categoryId: true } } },
    }),
    db.product.count({ where }),
  ])
  if (byPrice)
    items.sort((a, b) => (q.sort === 'low' ? 1 : -1) * (a.variants[0].price - b.variants[0].price))
  const choices = {
    category: options.map((v) => v.product.categoryId),
    brand: options.map((v) => v.product.brand),
    size: options.map((v) => v.size),
    color: options.map((v) => v.color),
    rating: ['4', '3', '2', '1'],
    sort: ['new', 'low', 'high'],
  }
  return (
    <div className="stack">
      <h1>{sub || q.q || (root === 'deals' ? 'Deals' : 'All products')}</h1>
      <form className="box filters" action={root === 'deals' ? '/deals' : '/products'}>
        {Object.entries(choices).map(([k, arr]) => (
          <label key={k}>
            {k}
            <select name={k} defaultValue={k === 'category' ? query.category : q[k]}>
              <option value="">Any</option>
              {[...new Set(arr)].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Max ₹<input type="number" name="max" defaultValue={q.max} />
        </label>
        <label className="row">
          <input name="available" type="checkbox" defaultChecked={!!q.available} /> In stock
        </label>
        <input type="hidden" name="q" value={q.q || ''} />
        <input type="hidden" name="store" value={q.store || ''} />
        <button type="submit">Apply</button>
      </form>
      <p>{total} results</p>
      <Cards items={byPrice ? items.slice(start, start + 12) : items} />
      <Pages q={q} total={total} />
    </div>
  )
}
export async function Listings({ u, id, q }: { u: Actor; id?: string; q: Input }) {
  const storeId = storeOf(u).id
  const policy = await db.policy.findUnique({ where: { id: 'main' } })
  if (id) {
    const item =
      id === 'new'
        ? undefined
        : await db.product.findFirst({ where: { storeId, id }, include: details })
    if (item === null) notFound()
    return (
      <Editor
        categories={await db.category.findMany({ where: { active: true } })}
        item={item}
        demo={demo}
      />
    )
  }
  const where = { storeId, status: q.status || { not: 'archived' } }
  const items = await db.product.findMany({
    where,
    include: details,
    orderBy: { updatedAt: 'desc' },
    skip: Math.max(0, Number(q.page || 1) - 1) * 12,
    take: 12,
  })
  return (
    <>
      <div className="between">
        <h1>Products</h1>
        <CTA href="/seller/products/new">Add product</CTA>
      </div>
      <div className="row">
        {['draft', 'published', 'archived'].map((status) => (
          <Link href={'?status=' + status} key={status}>
            {status}
          </Link>
        ))}
      </div>
      {items.map((p) => (
        <div className="box stack" key={p.id}>
          <h3>
            {p.title} · {p.status} {p.blocked ? '· Blocked' : ''}
          </h3>
          <p>Private cost {money(p.cost)}</p>
          {p.variants.map((v) => (
            <div key={v.id}>
              {v.sku} · {v.stock} units · {money(v.price)} · Est. profit{' '}
              {money(v.price - p.cost - Math.round((v.price * (policy?.fee ?? 500)) / 10000))}
            </div>
          ))}
          <div className="row">
            <Link href={'/seller/products/' + p.id + '/edit'}>Edit listing</Link>
            <Form op="listing" label="Archive" values={{ archive: p.id }} />
          </div>
        </div>
      ))}
      <Pages q={q} total={await db.product.count({ where })} />
    </>
  )
}
