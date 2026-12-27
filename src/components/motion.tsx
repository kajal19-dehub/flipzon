'use client'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Sun,
  Moon,
  Monitor,
  Search,
  AudioLines,
  ShoppingBag,
  Sofa,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
const scenes = [
  [
    'Electronics',
    'Sound that',
    'moves you.',
    'Immersive audio for your everyday escape.',
    'Ivory headphones in the afternoon sun',
  ],
  [
    'Fashion',
    'Carry a',
    'little luxury.',
    'Beautiful bags and easy layers for the season.',
    'Caramel handbag with a silk scarf',
  ],
  [
    'Home',
    'Settle into',
    'slow living.',
    'Bring a little more warmth to every room.',
    'A sunny reading nook with a soft ivory chair',
  ],
  [
    'Beauty',
    'A brighter',
    'daily ritual.',
    'Discover fresh scents and skincare essentials.',
    'Amber serum and fresh citrus',
  ],
]
export function MotionHero({ seller = false }: { seller?: boolean }) {
  const [i, set] = useState(0),
    [stop, pause] = useState(false),
    [visible, show] = useState(false),
    [hover, over] = useState(false)
  const pending = useRef(0)
  const ref = useRef<HTMLElement>(null),
    start = useRef(0)
  const reduced = useReducedMotion(),
    total = seller ? 3 : 4
  const playing = !stop && !hover && visible && !reduced
  useEffect(() => {
    const el = ref.current!
    let inside = false
    const check = () => show(inside && !document.hidden)
    const obs = new IntersectionObserver(([e]) => {
      inside = e.isIntersecting
      check()
    })
    obs.observe(el)
    document.addEventListener('visibilitychange', check)
    return () => {
      obs.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  async function transition(target: number, preview: boolean) {
    const ticket = ++pending.current
    if (!preview) {
      const image = new window.Image()
      image.src = '/hero' + target + '.webp'
      try {
        await image.decode()
      } catch {
        return
      }
    }
    if (ticket === pending.current) set(target)
  }
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => transition((i + 1) % total, seller), 5600)
    return () => clearTimeout(t)
  }, [i, total, playing, seller])
  function go(step: number) {
    pause(true)
    void transition((i + step + total) % total, seller)
  }
  const [category, a, b, subtitle, alt] = scenes[i],
    Icon = [AudioLines, ShoppingBag, Sofa, Sparkles][i]
  const duration = reduced ? 0 : 0.82
  return (
    <section
      ref={ref}
      tabIndex={0}
      aria-label={seller ? 'Seller preview' : 'Featured collections'}
      aria-roledescription="carousel"
      className={'hero ' + (seller ? 'selling' : '')}
      onMouseEnter={() => over(true)}
      onMouseLeave={() => over(false)}
      onFocus={() => pause(true)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1)
        if (e.key === 'ArrowRight') go(1)
      }}
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const d = start.current - e.changedTouches[0].clientX
        if (Math.abs(d) > 45) go(Math.sign(d))
      }}
    >
      <div className="stage">
        <AnimatePresence initial={false}>
          {seller ? (
            <motion.div
              className="sample box"
              key={i}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: duration / 2 }}
            >
              <small>FLIPZON SELLER STUDIO</small>
              <h2>{['Add a product', 'Fulfil orders', 'Track earnings'][i]}</h2>
              {
                [
                  'Add photos, sizes and prices.',
                  'Manage packing and shipping.',
                  'Review sales, fees and refunds.',
                ][i]
              }
              <div className="row bars">
                {[4, 2, 5, 3, 6, 4, 8].map((n, j) => (
                  <b style={{ height: 8 * n + i * j }} key={j} />
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={i}
              className="frame"
              initial={{ x: 30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -28, opacity: 0 }}
              transition={{ duration, ease: [0.26, 0.55, 0.32, 1] }}
            >
              <Image
                unoptimized
                preload={i === 0}
                loading={i === 0 ? undefined : 'eager'}
                fill
                src={'/hero' + i + '.webp'}
                alt={alt}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {!seller && visible && (
          <link rel="prefetch" as="image" href={'/hero' + ((i + 1) % 4) + '.webp'} />
        )}
      </div>
      <div className="copy">
        <AnimatePresence mode="wait">
          <motion.div
            key={seller ? 0 : i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: duration * 0.36 }}
          >
            <span className="label">
              <Icon size={17} />
              {seller ? 'Flipzon for sellers' : category + ' edit'}
            </span>
            <h1>
              {seller ? 'Your store,' : a}
              <br />
              <em>{seller ? 'your story.' : b}</em>
            </h1>
            <p>{seller ? 'Reach shoppers across India with one simple workspace.' : subtitle}</p>
            <Link
              className="btn"
              href={seller ? '/signup?intent=seller' : '/categories/' + category.toLowerCase()}
            >
              {seller ? 'Start selling' : 'Shop ' + category.toLowerCase()} <ArrowRight size={18} />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="controls row">
        <button aria-label="Previous slide" onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        {Array.from({ length: total }, (_, j) => (
          <button
            key={j}
            aria-label={'Slide ' + (j + 1)}
            aria-current={i === j}
            className="dot"
            onClick={() => go(j - i)}
          />
        ))}
        <button aria-label="Next slide" onClick={() => go(1)}>
          <ChevronRight />
        </button>
        {visible && !reduced && (
          <button
            aria-label={stop ? 'Play' : 'Pause'}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => pause(!stop)}
          >
            {stop ? <Play /> : <Pause />}
          </button>
        )}
      </div>
    </section>
  )
}
export function Theme() {
  const [open, toggle] = useState(false)
  return (
    <div className="relative">
      <button
        className="icon theme"
        aria-expanded={open}
        aria-label="Theme"
        onClick={() => toggle(!open)}
      >
        <Sun />
        <Moon />
      </button>
      {open && (
        <div className="popover box">
          {[Sun, Moon, Monitor].map((Icon, i) => {
            const label = ['Light', 'Dark', 'System'][i]
            return (
              <button
                key={label}
                onClick={() => {
                  localStorage.mode = label
                  document.documentElement.dataset.mode = label
                  toggle(false)
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
export function SearchBox() {
  const [q, query] = useState(''),
    [hits, save] = useState<{ title: string; slug: string }[]>([])
  useEffect(() => {
    if (!q.trim()) return
    const c = new AbortController()
    const t = setTimeout(async () => {
      try {
        const res = await fetch('/api/search?q=' + encodeURIComponent(q), { signal: c.signal })
        if (res.ok) save(await res.json())
      } catch {
        if (!c.signal.aborted) save([])
      }
    }, 260)
    return () => {
      clearTimeout(t)
      c.abort()
    }
  }, [q])
  return (
    <form className="search row" action="/search">
      <Search size={20} />
      <input
        name="q"
        value={q}
        onChange={(e) => query(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') query('')
        }}
        autoComplete="off"
        aria-label="Search products"
        placeholder="Search products, brands and more…"
      />
      {q && hits.length > 0 && (
        <div className="popover box">
          {hits.map((h) => (
            <Link key={h.slug} onClick={() => query('')} href={'/products/' + h.slug}>
              {h.title}
            </Link>
          ))}
        </div>
      )}
    </form>
  )
}
