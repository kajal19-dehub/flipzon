'use client'
import { useRouter } from 'next/navigation'
import { useRef, useEffect, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (
      !el ||
      !window.IntersectionObserver ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          const target = entry.target as HTMLElement
          if (target.getBoundingClientRect().top > 0)
            target.animate(
              [
                { clipPath: 'inset(0 0 100% 0)', transform: 'translateY(10px)' },
                { clipPath: 'inset(0 0 0% 0)', transform: 'translateY(0)' },
              ],
              {
                duration: 740,
                delay: Number(target.dataset.reveal || 0) * 60,
                easing: 'cubic-bezier(.18,.72,.18,1)',
                fill: 'backwards',
              },
            )
          observer.unobserve(target)
        }
    })
    el.querySelectorAll('[data-reveal]').forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [children])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
export function OrderBy({ sort }: { sort: string }) {
  const router = useRouter()
  return (
    <label className="order-by">
      <select
        aria-label="Order by"
        value={sort}
        onChange={(e) =>
          router.push(location.pathname + (e.target.value ? '?sort=' + e.target.value : ''), {
            scroll: false,
          })
        }
      >
        <option value="">Order by</option>
        <option value="low">Price ↑</option>
        <option value="high">Price ↓</option>
        <option value="name">Name A–Z</option>
      </select>
      <ChevronDown size={16} />
    </label>
  )
}
