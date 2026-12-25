import { useMemo, useState } from 'react'
import { Minus, Plus, Search, X } from 'lucide-react'

import { CONSTELLATIONS } from '@/lib/constellations'
import { recallAt } from '@/lib/memory'
import { type Word, plural, sensesOf, shortDate } from '@/lib/words'
import { cn } from '@/lib/utils'

const DAY_MS = 86_400_000
const SHOWN = 40

/* The sky itself, to wander in. Two things sit over it: a way to find a
   word, and a way to wind the sky forward and see what will have gone
   dark if nothing is done about it. */
export function SkyScreen({
  words,
  now,
  days,
  onDays,
  examIn,
  onFind,
  onZoom,
}: {
  words: Word[]
  now: number
  days: number
  onDays: (d: number) => void
  /** whole days to the exam, if there is one ahead */
  examIn: number | null
  onFind: (id: string) => void
  onZoom: (factor: number) => void
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const query = q.trim().toLowerCase()
  const horizon = examIn !== null && examIn > 0 ? Math.min(180, examIn) : 60

  const found = useMemo(() => {
    if (!query) return []
    const groups = new Set(
      CONSTELLATIONS.filter((c) => c.name.toLowerCase().includes(query)).flatMap((c) => c.words),
    )
    const rank = (w: Word) =>
      w.word === query ? 0 : w.word.startsWith(query) ? 1 : w.word.includes(query) ? 2 : 3
    return words
      .filter(
        (w) =>
          w.word.includes(query) || groups.has(w.word) || w.gloss.toLowerCase().includes(query),
      )
      .sort((a, b) => rank(a) - rank(b) || a.word.localeCompare(b.word))
  }, [words, query])

  const standing = useMemo(() => {
    const at = now + days * DAY_MS
    let bright = 0
    let fading = 0
    for (const w of words) {
      const r = recallAt(w.memory, at)
      if (r === null) continue
      if (r >= 0.9) bright++
      else fading++
    }
    return { bright, fading, met: bright + fading }
  }, [words, now, days])

  const pick = (id: string) => {
    setOpen(false)
    setQ('')
    onFind(id)
  }

  const isExam = examIn !== null && Math.round(days) === examIn
  const when = isExam ? 'On exam day' : `By ${shortDate(new Date(now + days * DAY_MS))}`

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-24 wide:left-24 wide:pb-6">
      <h1 className="sr-only">Your sky</h1>

      <div className="pointer-events-auto relative w-full max-w-[400px] max-wide:mx-auto">
        <Search className="text-ink-2 pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && found[0]) pick(found[0].id)
            if (e.key === 'Escape') setOpen(false)
          }}
          aria-label="Find a word"
          placeholder="Find a word or a meaning"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          className="field bg-surface border-line rounded-full pr-12 pl-12"
        />
        {q && (
          <button
            type="button"
            aria-label="Clear"
            onClick={() => setQ('')}
            className="btn btn-icon absolute top-0.5 right-1"
          >
            <X className="size-5" />
          </button>
        )}
        {open && query && (
          <div className="bg-surface scroll absolute inset-x-0 top-full mt-2 max-h-[50dvh] overflow-y-auto rounded-[28px] p-2">
            {found.length === 0 ? (
              <p className="text-ink-2 p-4">
                Nothing matches “{q.trim()}”. You can add it from Read.
              </p>
            ) : (
              <ul>
                {found.slice(0, SHOWN).map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => pick(w.id)}
                      className="hover:bg-raised block w-full rounded-[16px] px-4 py-2.5 text-left"
                    >
                      <span className="font-word block text-lg leading-tight">{w.word}</span>
                      <span className="text-ink-2 block truncate">{sensesOf(w)[0]}</span>
                    </button>
                  </li>
                ))}
                {found.length > SHOWN && (
                  <li className="text-ink-3 px-4 py-3">
                    {found.length - SHOWN} more. Keep typing to narrow it down.
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="flex items-end justify-between gap-4">
        <div className="bg-surface pointer-events-auto w-full max-w-[400px] rounded-[28px] px-6 py-4 max-wide:mx-auto">
          {standing.met === 0 ? (
            <p className="text-ink-2">
              Every ring is a word you have not met. They light up as you learn them. Drag to look
              around, and tap one to read it.
            </p>
          ) : (
            <>
              <p aria-live="polite">
                {days < 0.5 ? (
                  <>
                    Now: <span className="text-moon font-semibold">{standing.bright} bright</span>,{' '}
                    <span className="text-ember font-semibold">{standing.fading} fading</span>.
                  </>
                ) : (
                  <>
                    {when}, with no reviews:{' '}
                    <span className="text-moon font-semibold">{standing.bright} bright</span>,{' '}
                    <span className="text-ember font-semibold">{standing.fading} fading</span>.
                  </>
                )}
              </p>
              <input
                type="range"
                min={0}
                max={horizon}
                step={0.25}
                value={Math.min(days, horizon)}
                onChange={(e) => onDays(Number(e.target.value))}
                aria-label="Wind the sky forward"
                aria-valuetext={days < 0.5 ? 'now' : plural(Math.round(days), 'day') + ' ahead'}
                className="wind mt-3"
                style={{ '--at': `${(Math.min(days, horizon) / horizon) * 100}%` } as React.CSSProperties}
              />
              <div className="text-ink-3 mt-1 flex justify-between text-xs">
                <span>Now</span>
                <span>
                  {examIn !== null && examIn === horizon ? 'Exam day' : `${horizon} days`}
                </span>
              </div>
            </>
          )}
        </div>
        <div className={cn('bg-surface pointer-events-auto hidden rounded-full p-1 wide:grid')}>
          <button type="button" aria-label="Zoom in" onClick={() => onZoom(1.5)} className="btn btn-icon">
            <Plus className="size-5" />
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => onZoom(1 / 1.5)} className="btn btn-icon">
            <Minus className="size-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
