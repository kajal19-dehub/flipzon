import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { notFound } from 'next/navigation'
import { db, money } from '@/lib/db'
import { collection, edits, openAirId, studio, imagePath, photoCaption } from '@/lib/open-air'
import { details, publicWhere, type Item } from './catalog'
import { WishButton } from '@/components/wishlist'
import { Cover } from '@/components/gallery'
import { OrderBy, Reveal } from '@/components/edition'

export async function openAir() {
  const items = await db.product.findMany({
    where: { ...publicWhere, id: { in: collection.map(openAirId) } },
    include: details,
  })
  const byId = new Map(items.map((i) => [i.id, i]))
  return (keys: string[]) => keys.flatMap((key) => byId.get(openAirId(key)) ?? [])
}
export function Art({
  name,
  alt = '',
  eager = false,
}: {
  name: string
  alt?: string
  eager?: boolean
}) {
  return (
    <Image
      src={imagePath(name)}
      alt={alt}
      width={720}
      height={540}
      unoptimized
      loading={eager ? 'eager' : 'lazy'}
    />
  )
}
export function ProductGrid({ items }: { items: Item[] }) {
  return (
    <div className="pieces">
      {items.map((item, i) => {
        const v = item.variants[0]
        return (
          <article key={item.id} data-product={item.id}>
            <Cover
              href={'/products/' + item.slug}
              reveal={i % 4}
              eager={i < 4}
              photos={item.photos.map(({ id, url, alt }) => ({ id, url, alt }))}
            >
              <div className="piece-title">
                <h3>{item.title}</h3>
                <span>{money(v.price)}</span>
              </div>
              <small>
                {v.color}
                {!item.variants.some((v) => v.stock) && ' · Sold out'}
              </small>
            </Cover>
            <WishButton compact productId={item.id} id={v.id} />
          </article>
        )
      })}
    </div>
  )
}
export async function sellerProducts(department?: string, take?: number) {
  const matches = { equals: department, mode: 'insensitive' as const }
  return db.product.findMany({
    where: {
      ...publicWhere,
      id: { notIn: collection.map(openAirId) },
      ...(department
        ? {
            OR: [
              { category: { name: matches } },
              { subcategory: { startsWith: department, mode: 'insensitive' as const } },
              ...(department === 'accessories'
                ? []
                : [{ subcategory: { equals: 'unisex', mode: 'insensitive' as const } }]),
            ],
          }
        : {}),
    },
    include: details,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take,
  })
}
export async function Shop({ sub, sort }: { sub?: string; sort?: string }) {
  const tab = ['', 'women', 'men', 'accessories'].indexOf(sub || '')
  if (tab < 0) notFound()
  const keys = tab ? edits[sub as keyof typeof edits] : collection
  const [select, sellerItems] = await Promise.all([openAir(), sellerProducts(sub)])
  const items = [...sellerItems, ...select(keys)]
  if (sort === 'low' || sort === 'high')
    items.sort((a, b) => (a.variants[0].price - b.variants[0].price) * (sort === 'low' ? 1 : -1))
  if (sort === 'name') items.sort((a, b) => a.title.localeCompare(b.title))
  const labels = ['Shop all', 'Women', 'Men', 'Accessories']
  return (
    <Reveal className="edition shop-edit">
      <h1 key={tab} className="big-title">
        <span>{labels[tab]}</span>
      </h1>
      <div className="tabs">
        {labels.map((label, i) => (
          <Link
            key={label}
            aria-current={i === tab ? 'page' : undefined}
            href={i ? '/shop/' + label.toLowerCase() : '/shop'}
          >
            {label}
          </Link>
        ))}
        <OrderBy sort={sort || ''} />
      </div>
      {items.length ? (
        <ProductGrid items={items} />
      ) : (
        <p>
          This collection is between releases. <Link href="/products">See all products →</Link>
        </p>
      )}
    </Reveal>
  )
}
export async function Lookbook() {
  const select = await openAir()
  const looks = select(['jacket', ...studio, 'shades'])
  return (
    <Reveal className="edition journal">
      <h1 className="big-title">
        <span>Lookbook</span>
      </h1>
      <div className="journal-heading">
        <h2>City in Motion</h2>
        <span>The street series · 01</span>
      </div>
      <div className="look-list">
        {looks.map((p, i) => {
          const pic =
            p.photos.find((x) => x.url.includes('-look.webp')) || p.photos[1] || p.photos[0]
          return (
            <Link key={p.id} href={'/products/' + p.slug}>
              <div data-reveal={i % 2}>
                {pic && (
                  <Image
                    unoptimized
                    src={pic.url}
                    alt={photoCaption(pic)}
                    loading={i < 4 ? 'eager' : 'lazy'}
                    width={520}
                    height={640}
                  />
                )}
              </div>
              <span>
                0{i + 1} / {p.title} <ArrowUpRight size={20} />
              </span>
            </Link>
          )
        })}
      </div>
      {!looks.length && <Art name="campaign" alt="Espresso blouson in the evening light" />}
      <Link className="under-link" href="/shop">
        Shop the collection <ArrowUpRight />
      </Link>
    </Reveal>
  )
}
export function About({ size = false }: { size?: boolean }) {
  return (
    <div className="edition journal">
      <h1 className="big-title">
        <span>{size ? 'Size guide' : 'About Flipzon'}</span>
      </h1>
      <div className="about-layout">
        <Art
          eager
          name={size ? 'fabric' : 'campaign'}
          alt={
            size ? 'Denim, blue knit and vermilion fabric' : 'The Dusk Blouson in the evening light'
          }
        />
        <div className="stack">
          {size ? (
            <>
              <h2>Find your fit</h2>
              <p>
                Compare a piece you already wear with the measurements in the product description.
                Lay it flat, smooth out the fabric and measure straight across.
              </p>
              <h3>Shirts, jackets and knits</h3>
              <p>
                Measure between the underarms for width and from the top of the shoulder to the hem
                for length. Leave room for layers under outerwear.
              </p>
              <h3>Trousers and skirts</h3>
              <p>
                Measure the waistband from end to end and double it for the waist. For trousers,
                measure the inside leg from seam to hem.
              </p>
              <p>
                Sizing varies by seller. If measurements are missing,{' '}
                <Link href="/contact">ask us about a product</Link> before ordering.
              </p>
            </>
          ) : (
            <>
              <h2>Getting dressed for the city</h2>
              <p>
                At Flipzon, we bring independent stores across India together so you can find a
                whole outfit in one place.
              </p>
              <p>
                We started City in Motion with the colours we see on a walk home. A red flash in
                traffic. The blue of a shop shutter. A marigold scarf in the last patch of sun.
              </p>
              <Link href="/lookbook">
                Browse the lookbook <ArrowUpRight />
              </Link>
              <Link href="/discover">
                Discover more from Flipzon <ArrowUpRight />
              </Link>
              <Link href="/sell">
                Sell on Flipzon <ArrowUpRight />
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
