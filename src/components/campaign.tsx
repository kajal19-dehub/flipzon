'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { imagePath } from '@/lib/open-air'

const stories = [
  {
    image: 'city',
    title: 'City in',
    accent: 'Motion',
    label: 'The new collection',
    action: 'Shop collection',
    url: '/shop',
    alt: 'Vermilion windbreaker in the late afternoon sun',
  },
  {
    image: 'dusk',
    title: 'After',
    accent: 'Hours',
    label: 'The menswear edit',
    action: 'Shop men',
    url: '/shop/men',
    alt: 'Espresso brown blouson over a cream tee',
  },
  {
    image: 'details',
    title: 'Final',
    accent: 'Touches',
    label: 'The accessories edit',
    action: 'Shop accessories',
    url: '/shop/accessories',
    alt: 'Sculpted sunglasses and a red shoulder bag on sunlit stone',
  },
]

export function Campaign() {
  const [index, setIndex] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const story = stories[index]
  function step(delta: number) {
    setIndex((current) => (current + delta + stories.length) % stories.length)
  }
  return (
    <section
      className="campaign"
      aria-label="Seasonal collections"
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        const t = e.touches[0]
        touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const t = e.changedTouches[0]
        const dx = t.clientX - touch.current.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - touch.current.y) * 1.5)
          step(dx < 0 ? 1 : -1)
        touch.current = null
      }}
    >
      {stories.map(({ image, alt }, i) => (
        <Image
          key={image}
          className={'campaign-photo ' + image}
          aria-hidden={index !== i}
          src={imagePath(image)}
          alt={alt}
          fill
          unoptimized
          fetchPriority={i === 0 ? 'high' : 'low'}
          loading="eager"
        />
      ))}
      <div className="campaign-copy" aria-live="polite" aria-atomic="true">
        <div key={story.image}>
          <p className="kicker">{story.label}</p>
          <h1>
            {story.title} <em>{story.accent}</em>
          </h1>
        </div>
        <div className="campaign-actions">
          <Link href={story.url}>
            {story.action} <ArrowRight size={18} />
          </Link>
          <Link href="/lookbook">
            Lookbook <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      <div className="campaign-controls">
        <span aria-hidden="true">0{index + 1}</span>
        <div className="track">
          {stories.map(({ title, accent }, i) => (
            <button
              key={title}
              aria-label={'Show ' + title + ' ' + accent}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <span aria-hidden="true">0{stories.length}</span>
        <button aria-label="Previous collection" onClick={() => step(-1)}>
          <ArrowLeft size={20} />
        </button>
        <button aria-label="Next collection" onClick={() => step(1)}>
          <ArrowRight size={20} />
        </button>
      </div>
    </section>
  )
}

type Outfit = {
  image: string
  title: string
  note: string
  pieces: { slug: string; title: string; photo: string; price: string; available: boolean }[]
}
export function Outfits({ looks }: { looks: Outfit[] }) {
  const [index, setIndex] = useState(0)
  const look = looks[index] || looks[0]
  if (!look) return null
  return (
    <section className="outfits" aria-label="Shop the look">
      <div className="outfit-photo">
        <Image
          key={look.image}
          unoptimized
          src={imagePath(look.image)}
          width={800}
          height={1000}
          alt={look.title}
        />
      </div>
      <div className="outfit-content">
        <div className="outfit-select">
          <p className="kicker">Shop the look</p>
          {looks.map(({ title }, i) => (
            <button
              key={title}
              aria-label={'Show outfit ' + (i + 1) + ' — ' + title}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              0{i + 1}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <h2>{look.title}</h2>
          <p>{look.note}</p>
          {look.pieces.map((piece) => (
            <Link key={piece.slug} href={'/products/' + piece.slug}>
              <Image unoptimized src={piece.photo} width={60} height={75} alt="" />
              <span>
                {piece.title}
                <small>{piece.available ? piece.price : 'Sold out'}</small>
              </span>
              <ArrowUpRight size={19} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
