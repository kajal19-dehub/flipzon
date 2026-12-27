import { db, money } from '@/lib/db'
import { Actor } from './auth'
import { Form } from '@/components/form'
import { Field } from './account'
import { CTA } from '@/components/ui'
import { PhotoView } from '@/components/gallery'
import { Actions } from '@/components/bag'
import Link from 'next/link'
import { pictures } from './catalog'
export async function Buyer({ u, root }: { u: Actor; root: string }) {
  const userId = u.id
  const addresses = await db.address.findMany({ where: { userId } })
  if (root === 'addresses')
    return (
      <div className="pair">
        <div className="stack">
          <h1>Addresses</h1>
          {addresses.map((a) => (
            <div key={a.id} className="box stack">
              {[a.name, a.phone, a.street, a.city, a.state, a.pin].join(', ')}
              <Form op="delete-address" label="Remove" values={{ id: a.id }} />
            </div>
          ))}
          <CTA href="/cart">Back to cart</CTA>
        </div>
        <div className="box stack">
          <h2>Add an address</h2>
          <Form op="address" label="Save address">
            {['name', 'phone', 'street', 'city', 'state', 'pin'].map((name) => (
              <Field key={name} name={name} />
            ))}
          </Form>
        </div>
      </div>
    )
  const kind = root
  const rows = await db.pick.findMany({
    where: { userId, kind },
    include: { variant: { include: { product: { include: { photos: pictures } } } } },
    orderBy: { updatedAt: 'desc' },
    take: kind === 'recent' ? 12 : 100,
  })
  return (
    <div className="stack">
      <div className="between">
        <h1 className="capitalize">{root}</h1>
        <CTA href="/products">Browse products</CTA>
      </div>
      {!rows.length && <p>Nothing here yet.</p>}
      <div className={kind === 'compare' ? 'products' : 'stack'}>
        {rows.map(({ id, qty, variant: v }) => {
          const p = v.product,
            values = { kind, variantId: v.id }
          return (
            <div className="box row" key={id}>
              <div style={{ width: 100 }}>
                <PhotoView p={p.photos[0]} />
              </div>
              <div className="stack flex-1">
                <Link href={'/products/' + p.slug}>{p.title}</Link>
                <p>
                  {v.color} · {v.size} · {money(v.price)} × {qty} · {v.stock} left
                </p>
                {kind === 'compare' && (
                  <p>
                    {p.brand} · {p.specs} · {p.warranty}
                  </p>
                )}
                <Actions id={v.id} stock={v.stock} />
              </div>
              <Form op="remove" values={values} label="Remove" />
            </div>
          )
        })}
      </div>
    </div>
  )
}
