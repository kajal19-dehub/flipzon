'use client'
import { Actions } from './bag'
import Image from 'next/image'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Maximize2, Images, X } from 'lucide-react'
import { photoCaption } from '@/lib/open-air'
import { money } from '@/lib/shared'
import type { Photo, Variant } from '@prisma/client'
export function PhotoView({ p, eager = false }: { p: Photo; eager?: boolean }) {
  const [failed, set] = useState(false)
  return failed ? (
    <span className="box">Image unavailable · {photoCaption(p)}</span>
  ) : (
    <Image
      unoptimized
      loading={eager ? 'eager' : 'lazy'}
      src={p.url}
      alt={photoCaption(p)}
      width={500}
      height={500}
      onError={() => set(true)}
    />
  )
}
export function Cover({ photos }: { photos: Photo[] }) {
  const [second, toggle] = useState(false)
  return (
    <div className={'cover ' + (second ? 'second' : '')}>
      {photos.slice(0, 2).map((p) => (
        <PhotoView key={p.id} p={p} />
      ))}
      {photos[1] && (
        <button aria-label="Switch image" className="icon" onClick={() => toggle(!second)}>
          <Images size={18} />
        </button>
      )}
    </div>
  )
}
export function Price({ v }: { v: Variant }) {
  return (
    <div>
      <strong>{money(v.price)}</strong>{' '}
      {v.price < v.mrp && (
        <>
          <s className="muted">{money(v.mrp)}</s>{' '}
          <small className="ok">{Math.round(((v.mrp - v.price) * 100) / v.mrp)}% off</small>
        </>
      )}
      <p>{v.stock ? v.stock + ' in stock' : 'Out of stock'}</p>
    </div>
  )
}
export function Gallery({
  photos,
  variants,
  heading,
  children,
}: {
  photos: Photo[]
  variants: Variant[]
  heading: React.ReactNode
  children: React.ReactNode
}) {
  const reduced = useReducedMotion()
  const [i, set] = useState(0),
    [v, choose] = useState(variants[0]),
    [zoom, toggle] = useState(false)
  return (
    <>
      <div className="stack product-images">
        <Dialog.Root>
          <Dialog.Trigger className="mainphoto" aria-label="Enlarge product photo">
            <AnimatePresence initial={false}>
              <motion.span
                className="gallery-image"
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.34 }}
              >
                <PhotoView eager p={photos[i]} />
              </motion.span>
            </AnimatePresence>
            <Maximize2 />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content className="viewer" aria-describedby={undefined}>
              <div className="between">
                <Dialog.Title>{photoCaption(photos[i])}</Dialog.Title>
                <Dialog.Close aria-label="Close">
                  <X />
                </Dialog.Close>
              </div>
              <button
                aria-label="Toggle zoom"
                className={zoom ? 'zoom' : ''}
                onClick={() => toggle(!zoom)}
              >
                <PhotoView p={photos[i]} />
              </button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div className="row">
          {photos.map((p, j) => (
            <button
              key={p.id}
              aria-label={'View image ' + (j + 1)}
              className="thumb"
              aria-pressed={i === j}
              onClick={() => set(j)}
            >
              <PhotoView p={p} />
            </button>
          ))}
        </div>
      </div>
      <div className="stack box product-info">
        {heading}
        <div className="detail-price">
          <Price v={v} />
        </div>
        <span>
          {v.color} · {v.size}
        </span>
        <div className="row sizes">
          {variants.map((opt) => (
            <button
              className="pill"
              aria-pressed={opt === v}
              onClick={() => {
                choose(opt)
                if (v.color !== opt.color)
                  set(
                    Math.max(
                      0,
                      photos.findIndex((p) => p.color === opt.color),
                    ),
                  )
              }}
              key={opt.id}
            >
              {variants.some((item) => item.color !== v.color)
                ? opt.color + ' · ' + opt.size
                : opt.size}
            </button>
          ))}
        </div>
        <Actions detail stock={v.stock} id={v.id} />
        <small>SKU {v.sku}</small>
        {children}
      </div>
    </>
  )
}
