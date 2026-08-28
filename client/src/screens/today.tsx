import type * as React from 'react'
import { useState } from 'react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { TierFilter } from '@/components/lexeme/tier-filter'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  LEVELS,
  TIERS,
  type Tier,
  type Word,
  type Collection,
  type Root,
  type Miss,
  carrying,
  countAtLevel,
  dailyIn,
  dueIn,
  findWord,
  hueOf,
  dateLine,
  dayOf,
  minutesFor,
} from '@/lib/words'
import { hueClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* ============================================================
   TODAY

   One hero, one loud button, two quiet lists. The hero is the wall: the
   words you are actually carrying — everything you have started, plus
   what is queued for today. Not the whole collection; 424 words is not a
   wall, it is a page of text.

   Size is mastery, hue is tier. Picking a tier dims the rest rather than
   removing it — you want to see the tier's shape inside the whole — but
   every number on the screen follows the filter.
   ============================================================ */

export function Today({
  words,
  collections,
  roots,
  misses,
  collection,
  daily,
  startedAt,
  onStart,
}: {
  words: Word[]
  collections: Collection[]
  roots: Root[]
  misses: Miss[]
  collection: number
  /** words a day, as chosen on Home */
  daily: number
  /** when this collection was started, which is what day 1 means */
  startedAt: Date
  onStart: (tier: Tier | null) => void
}) {
  const [tier, setTier] = useState<Tier | null>(null)

  const active = collections.find((c) => c.id === collection)
  const wall = carrying(words, collection, tier, daily)
  const due = dueIn(words, collection, tier)
  const today = dailyIn(words, collection, tier, daily)
  const tierName = tier === null ? null : TIERS[tier].name

  return (
    <div className="pt-1">
      <header className="px-5">
        <Eyebrow>
          {dateLine()} · day {dayOf(startedAt)}
        </Eyebrow>
        <h1
          className="font-display text-fg lit-woad mt-2.5 text-4xl leading-[1.05] font-normal tracking-[-0.02em]"
          style={{ '--lit-strength': '26%' } as React.CSSProperties}
        >
          {today.length} {today.length === 1 ? 'word is' : 'words are'}
          <br />
          ready for you
        </h1>
        <p className="text-fg-2 mt-2.5 max-w-[300px] text-[13px] leading-relaxed">
          {tierName
            ? `${tierName} in ${active?.name ?? 'this collection'} — ${due.length} still to go in this tier.`
            : `${active?.name ?? 'This collection'} — ${due.length} still to go, ${daily} a day.`}
        </p>
      </header>

      <div className="pt-[18px]">
        <TierFilter words={words} collection={collection} tier={tier} onChange={setTier} />
      </div>

      {/* HERO — the wall */}
      <div className="px-5 pt-1">
        <Card className="bloom-logwood ring-hairline gap-0 rounded-[26px] p-[18px]">
          {wall.length === 0 ? (
            <p className="text-fg-muted py-4 text-center text-[13px] leading-relaxed">
              Nothing carried in this tier yet. Start a session and it fills up.
            </p>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-[13px] gap-y-[9px]">
              {wall.map((w) => {
                const level = LEVELS[w.mastery]
                return (
                  <span
                    key={w.word}
                    className={cn(
                      'font-display leading-none transition-opacity duration-200',
                      hueClass(hueOf(w)),
                      level.hued ? 'text-hue' : 'text-fg-faint',
                      level.hued && 'lit-hue',
                      w.mastery !== 1 && 'lit-dim',
                    )}
                    style={{ fontSize: level.size, fontWeight: level.weight }}
                  >
                    {w.word}
                  </span>
                )
              })}
            </div>
          )}

          {/* the legend is the key to the whole screen, so it lives with it */}
          <div className="border-hairline mt-[18px] flex flex-wrap gap-x-4 gap-y-2 border-t pt-3.5">
            {LEVELS.map((level, i) => (
              <div key={level.name} className="flex items-baseline gap-1.5">
                <span
                  className={cn(
                    'font-display text-sm leading-none',
                    level.hued ? 'text-woad' : 'text-fg-faint',
                  )}
                  style={{ fontWeight: level.weight }}
                >
                  Aa
                </span>
                <span className="font-data text-fg-muted text-[9.5px] tracking-[0.1em] uppercase">
                  {level.name}
                </span>
                <span className="font-data text-fg-faint text-[9.5px]">
                  {countAtLevel(words, i, collection, tier, daily)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* the one loud button on the screen */}
      <div className="px-5 pt-4">
        <Button
          onClick={() => onStart(tier)}
          disabled={today.length === 0}
          className="press bg-accent text-accent-fg glow-accent h-auto w-full justify-between rounded-[22px] px-5 py-4 disabled:opacity-40 disabled:shadow-none"
        >
          <span className="text-[15.5px] font-semibold">
            {today.length === 0 ? 'Nothing left here' : 'Start the session'}
          </span>
          <span className="font-data text-[11.5px] opacity-70">
            {today.length === 0
              ? 'ALL MASTERED'
              : `${today.length} WORDS · ~${minutesFor(today.length)} MIN`}
          </span>
        </Button>
      </div>

      {/* roots */}
      {roots.length > 0 && (
      <section className="px-5 pt-6">
        <Eyebrow className="mb-[11px]">Roots you're building</Eyebrow>
        <Card className="ring-hairline gap-4 p-4">
          {roots.map((r) => (
            <div key={r.root} className={hueClass(r.hue)}>
              <div className="flex items-baseline justify-between gap-2.5">
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="font-data text-hue lit-hue lit-dim text-[12.5px]">{r.root}</span>
                  <span className="font-display text-fg-muted text-[13px] italic">{r.gloss}</span>
                </div>
                <span className="font-data text-fg-muted shrink-0 text-[10.5px]">
                  {r.have}/{r.total}
                </span>
              </div>
              {/* one segment per word in the family: a count, not a percentage */}
              <div className="mt-2 flex gap-1">
                {Array.from({ length: r.total }).map((_, j) => (
                  <div
                    key={j}
                    className={cn(
                      'h-[5px] flex-1 rounded-full',
                      j < r.have ? 'bg-hue glow-hue' : 'bg-sunken',
                    )}
                  />
                ))}
              </div>
            </div>
          ))}
        </Card>
      </section>
      )}

      {/* slipped */}
      {misses.length > 0 && (
      <section className="px-5 pt-[22px]">
        <Eyebrow className="mb-[11px]">Slipped recently</Eyebrow>
        <Card className="ring-hairline gap-0 p-4">
          <div>
            {misses.map((m, i) => {
              const w = findWord(words, m.word)
              return (
                <div
                  key={m.word}
                  className={cn(
                    w && hueClass(hueOf(w)),
                    i > 0 && 'border-hairline mt-3.5 border-t pt-3.5',
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-hue lit-hue lit-dim text-[19px] leading-none">
                      {m.word}
                    </span>
                    <span className="font-data text-fg-faint text-[10px]">{m.ago}</span>
                  </div>
                  <div className="text-fg-muted mt-[5px] text-[11.5px]">{m.note}</div>
                </div>
              )
            })}
          </div>
          <Button
            variant="outline"
            className="press border-control text-fg mt-4 h-auto w-full rounded-xl bg-transparent py-2.5 text-[12.5px] font-medium"
          >
            Drill these {misses.length === 2 ? 'two' : misses.length}
          </Button>
        </Card>
      </section>
      )}
    </div>
  )
}
