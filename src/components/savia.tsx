'use client'
import * as Dialog from '@radix-ui/react-dialog'
import { Sparkles, X, Send } from 'lucide-react'
import { useEffect, useState, useRef } from 'react'
import { useReady } from './form'
import Link from 'next/link'
import type { Fact } from '@/features/savia'
type Entry = { question: string; answer: string; local?: boolean; cards?: Fact[] }
export function Savia({ inline = false }: { inline?: boolean }) {
  const [open, toggle] = useState(inline),
    ready = useReady()
  if (inline) return <Chat close={() => {}} />
  return (
    <Dialog.Root open={open} onOpenChange={toggle}>
      <Dialog.Trigger disabled={!ready} aria-label="Savia" title="Ask Savia" className="savia">
        <Sparkles size={21} />
        Savia
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="chat panel">
          <div className="between">
            <Dialog.Title>Savia</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description>Shopping and seller help</Dialog.Description>
          <Chat close={() => toggle(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
function Chat({ close }: { close: () => void }) {
  const [items, update] = useState<Entry[]>([]),
    [busy, set] = useState(false),
    [error, fail] = useState(''),
    [info, save] = useState<{ enabled: boolean; seller: boolean }>(),
    [q, type] = useState('')
  const controller = useRef<AbortController | null>(null),
    log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const c = new AbortController()
    fetch('/api/savia', { signal: c.signal })
      .then((r) => r.json())
      .then((s) => {
        save(s)
        update(s.history)
      })
      .catch(() => {
        if (!c.signal.aborted) fail('Reopen Savia to retry.')
      })
    return () => {
      c.abort()
      controller.current?.abort()
    }
  }, [])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [items, busy])
  async function ask(question: string) {
    if (!question.trim() || busy) return
    const c = new AbortController()
    controller.current = c
    set(true)
    fail('')
    type('')
    const entry: Entry = { question, answer: '' }
    update([...items, entry])
    try {
      const r = await fetch('/api/savia', {
        method: 'POST',
        body: JSON.stringify({ q: question }),
        signal: c.signal,
      })
      if (!r.ok || !r.body)
        throw Error(
          r.status === 429 ? 'Rate limit reached. Try again later.' : 'Unable to connect.',
        )
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = '',
        complete = false
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          const data = JSON.parse(line)
          if (data.error) throw Error(data.error)
          if (data.text) {
            entry.answer = data.local ? data.text : entry.answer + data.text
            entry.local = data.local
          }
          if (data.cards) entry.cards = data.cards
          if (data.done) complete = true
        }
        update([...items, { ...entry }])
      }
      if (!complete) throw Error('Response interrupted.')
    } catch (e) {
      if (!c.signal.aborted) {
        fail(e instanceof Error ? e.message : 'Retry')
        type(question)
      }
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack chatbody">
      <small>
        {items.at(-1)?.local || !info?.enabled ? 'Flipzon store help' : 'Review suggestions'} ·
        Avoid personal details
      </small>
      <div ref={log} className="chatlog stack" aria-live="polite">
        {items.map((m, i) => (
          <div key={i} className="stack">
            <strong>{m.question}</strong>
            <p>{m.answer}</p>
            {m.cards?.map((c, j) => (
              <Link onClick={close} className="pill" key={j} href={c.href}>
                {c.label}
              </Link>
            ))}
          </div>
        ))}
        {busy && <p>Looking into it…</p>}
      </div>
      {error && <span role="alert">{error}</span>}
      <div className="row">
        {(info?.seller
          ? ['Low stock', 'Draft a listing']
          : ['Gifts under ₹2000', 'My orders', 'Returns']
        ).map((s) => (
          <button key={s} disabled={!info || busy} onClick={() => ask(s)}>
            {s}
          </button>
        ))}
      </div>
      <form
        className="between"
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
      >
        <input
          className="flex-1"
          placeholder="Ask Savia…"
          aria-label="Ask Savia"
          value={q}
          onChange={(e) => type(e.target.value)}
          maxLength={480}
        />
        {busy ? (
          <button type="button" onClick={() => controller.current?.abort()}>
            Stop
          </button>
        ) : (
          <button type="submit" aria-label="Send" disabled={!info}>
            <Send size={16} />
          </button>
        )}
      </form>
      <button
        disabled={busy}
        onClick={async () => {
          if ((await fetch('/api/savia', { method: 'DELETE' })).ok) update([])
          else fail('Delete failed. Retry.')
        }}
      >
        Delete history
      </button>
    </div>
  )
}
