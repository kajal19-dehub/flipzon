import Link from 'next/link'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import { Reveal } from '@/components/edition'
import { Campaign, Outfits } from '@/components/campaign'
import { Art, openAir, ProductGrid } from '@/features/edition'
import { arrivals } from '@/lib/open-air'
import { db, money } from '@/lib/db'

const looks = [
  {
    image: 'knit-look',
    title: 'A flash of cobalt',
    note: 'Let a loose knit fall over a fluid skirt. The canvas carryall keeps it casual.',
    keys: ['knit', 'skirt', 'carry'],
  },
  {
    image: 'chore-look',
    title: 'Off the clock',
    note: 'An open chore jacket, a clean white tee and a low navy cap for slow Sundays.',
    keys: ['chore', 'tee', 'cap'],
  },
  {
    image: 'runner',
    title: 'Red on red',
    note: 'Match the bag to the shell and give the colour room with wide chalk trousers.',
    keys: ['jacket', 'bag', 'trousers'],
  },
  {
    image: 'coat-look',
    title: 'The long way home',
    note: 'Leave the ends of a bright scarf loose over charcoal wool and dark denim.',
    keys: ['coat', 'scarf', 'denim'],
  },
]
export default async function Home() {
  const [select, policy] = await Promise.all([
    openAir(),
    db.policy.findUnique({ where: { id: 'main' } }),
  ])
  const recent = select(arrivals)
  const outfits = looks
    .map(({ keys, ...look }) => ({
      ...look,
      pieces: select(keys).map((item) => ({
        slug: item.slug,
        title: item.title,
        price: money(item.variants[0].price),
        photo: item.photos[0].url,
        available: item.variants.some((v) => v.stock > 0),
      })),
    }))
    .filter((look) => look.pieces.length)
  return (
    <Reveal className="edition front">
      <Campaign />
      {policy?.banner && <p className="notice">{policy.banner}</p>}
      <section className="departments">
        <div className="edit-heading">
          <h2>Shop by category</h2>
          <Link href="/shop">
            Shop all <ArrowRight size={18} />
          </Link>
        </div>
        <div className="department-grid">
          {['Women', 'Men', 'Accessories'].map((label, i) => (
            <Link key={label} href={'/shop/' + label.toLowerCase()} data-reveal={i}>
              <Art name={['women', 'men', 'details'][i]} />
              <span>
                {label}
                <ArrowUpRight strokeWidth={1.4} />
              </span>
            </Link>
          ))}
        </div>
      </section>
      <Outfits looks={outfits} />
      {recent.length > 0 && (
        <section>
          <div className="edit-heading">
            <h2>New arrivals</h2>
            <Link href="/shop">
              View collection <ArrowRight size={18} />
            </Link>
          </div>
          <ProductGrid items={recent} />
        </section>
      )}
      <section className="story-link">
        <Art name="cord-look" alt="Rust corduroy and denim on the steps" />
        <div>
          <p className="kicker">Flipzon lookbook · No. 01</p>
          <h2>
            One city, <em>six looks.</em>
          </h2>
          <p>
            From a first coffee on the steps to the last train home, see how we wear this season’s
            layers.
          </p>
          <Link href="/lookbook">
            Explore the lookbook <ArrowUpRight size={18} />
          </Link>
        </div>
        <Art name="coat-look" alt="Marigold scarf and charcoal coat" />
      </section>
    </Reveal>
  )
}
