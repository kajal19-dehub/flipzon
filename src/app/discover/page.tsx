import { Collections } from '@/features/shop'
import { MotionHero } from '@/components/motion'
import { categories, covers } from '@/lib/shared'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
export default async function Home() {
  return (
    <>
      <MotionHero />
      <section className="collection">
        <div className="between">
          <h2>Shop by category</h2>
          <Link href="/products">
            View all <ArrowRight size={16} />
          </Link>
        </div>
        <div className="cats">
          {categories.map((n, i) => (
            <Link key={n} href={'/categories/' + n.toLowerCase()}>
              <Image unoptimized src={'/' + covers[i] + '.webp'} width={150} height={150} alt="" />
              {n}
            </Link>
          ))}
        </div>
      </section>
      <Collections />
      <section className="box">
        <h2>Meet Savia</h2>Find gifts, compare prices and check your orders with your shopping
        assistant.
      </section>
    </>
  )
}
