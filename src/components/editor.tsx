'use client'
import { useState } from 'react'
import Image from 'next/image'
import { Form } from './form'
import type { Item } from '@/features/catalog'
import type { Category } from '@prisma/client'
const blank = {
  id: '',
  sku: '',
  size: 'Standard',
  color: 'Original',
  stock: 1,
  low: 3,
  price: '',
  mrp: '',
  before: 0,
}
export function Editor({
  item,
  categories,
  demo,
}: {
  item?: Item
  categories: Category[]
  demo: boolean
}) {
  const [rows, set] = useState(
    item?.variants.map((v) => ({
      ...v,
      before: v.stock,
      price: String(v.price / 100),
      mrp: String(v.mrp / 100),
    })) || [blank],
  )
  const [photos, update] = useState<{ url: string; alt: string; color: string }[]>(
    item?.photos || [],
  )
  const [msg, note] = useState('')
  function move(i: number, j: number) {
    const copy = [...photos]
    copy.splice(j, 0, ...copy.splice(i, 1))
    update(copy)
  }
  return (
    <Form
      op="listing"
      label="Save product"
      values={{
        id: item?.id || '',
        variants: JSON.stringify(rows),
        photos: JSON.stringify(photos),
      }}
    >
      <h1>{item ? 'Edit' : 'New'} product</h1>
      <div className="box fields">
        {(
          [
            'title',
            'brand',
            'manufacturer',
            'subcategory',
            'description',
            'specs',
            'shipping',
            'weight',
            'dimensions',
            'warranty',
            'returns',
            'tax',
          ] as const
        ).map((n) => (
          <label key={n}>
            {n}
            <input
              required
              name={n}
              defaultValue={item?.[n]}
              list={n === 'subcategory' ? 'shop-departments' : undefined}
            />
            {n === 'subcategory' && (
              <>
                <datalist id="shop-departments">
                  {['Women', 'Men', 'Accessories', 'Unisex'].map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <small>
                  Choose Women, Men, Accessories or Unisex for a shop tab. All published items
                  appear in Shop all.
                </small>
              </>
            )}
          </label>
        ))}
        <label>
          Category
          <select name="categoryId" defaultValue={item?.categoryId}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Private cost ₹
          <input
            required
            type="number"
            min="0"
            step=".01"
            name="cost"
            defaultValue={item ? item.cost / 100 : ''}
          />
        </label>
      </div>
      <h2>Variants · INR</h2>
      {rows.map((row, i) => (
        <div className="box fields" key={i}>
          {(['sku', 'color', 'size', 'price', 'mrp', 'stock', 'low'] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                required
                value={row[k]}
                type={['sku', 'color', 'size'].includes(k) ? 'text' : 'number'}
                min="0"
                step={['mrp', 'price'].includes(k) ? '.01' : '1'}
                onChange={(e) =>
                  set(rows.map((r, j) => (i === j ? { ...r, [k]: e.target.value } : r)))
                }
              />
            </label>
          ))}
          <button
            type="button"
            disabled={rows.length === 1}
            onClick={() => set(rows.filter((_, j) => j !== i))}
          >
            Remove variant
          </button>
        </div>
      ))}
      <button type="button" onClick={() => set([...rows, blank])}>
        + Add variant
      </button>
      <h2>Images</h2>
      <label>
        Upload JPEG, WebP or PNG · 5 MB
        <input
          type="file"
          accept="image/webp,image/jpeg,image/png"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            note('Uploading…')
            try {
              const res = await fetch('/api/upload', { method: 'POST', body: f })
              if (!res.ok) return note(await res.text())
              update([...photos, { url: (await res.json()).url, alt: '', color: '' }])
              note('')
            } catch {
              note('Upload failed')
            }
          }}
        />
      </label>
      {msg}
      {demo && (
        <button
          type="button"
          onClick={() =>
            update([...photos, { url: '/0.webp', alt: 'Wireless headphones', color: '' }])
          }
        >
          Use sample headphones image
        </button>
      )}
      {photos.map((p, i) => (
        <div
          key={i}
          draggable
          onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const j = Number(e.dataTransfer.getData('text/plain'))
            if (photos[j]) move(j, i)
          }}
          className="box row"
        >
          <Image src={p.url} alt={p.alt} unoptimized width={90} height={90} />
          {(['alt', 'color'] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                required={k === 'alt'}
                value={p[k]}
                onChange={(e) =>
                  update(photos.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)))
                }
              />
            </label>
          ))}
          <button type="button" disabled={!i} onClick={() => move(i, i - 1)}>
            Move up
          </button>
          <button type="button" onClick={() => update(photos.filter((_, j) => i !== j))}>
            Remove
          </button>
        </div>
      ))}
      <label>
        Visibility
        <select name="status" defaultValue={item?.status}>
          <option value="draft">Draft</option>
          <option value="published">Publish</option>
        </select>
      </label>
    </Form>
  )
}
