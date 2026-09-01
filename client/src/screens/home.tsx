import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { HueChip } from '@/components/lexeme/hue-chip'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  type Collection,
  type Word,
  DAILY_RATES,
  progressIn,
  tierMixIn,
} from '@/lib/words'
import { hueClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* ============================================================
   HOME

   The shelf. One card per collection, and a collection is a journey you
   can commit to: the GRE list, or your own reading, or whatever list
   gets added next.

   Committing means two decisions, so the card asks for both — which list,
   and how many words a day. Everything after this point (Today, Drill) is
   downstream of that choice, which is why it is a screen of its own
   rather than a dropdown somewhere.
   ============================================================ */

function TierMix({ words, collection }: { words: Word[]; collection: string }) {
  const mix = tierMixIn(words, collection)
  const total = mix.reduce((n, t) => n + t.count, 0)
  if (mix.length < 2) return null

  return (
    <div>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {mix.map((t) => (
          <div
            key={t.tier}
            className={cn(hueClass(t.hue), 'bg-hue glow-hue')}
            style={{ width: `${(t.count / total) * 100}%` }}
            title={`${t.name}: ${t.count}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {mix.map((t) => (
          <span
            key={t.tier}
            className={cn(hueClass(t.hue), 'font-data text-fg-muted text-[9.5px] tracking-[0.07em]')}
          >
            <span className="text-hue">{t.name.toUpperCase()}</span> {t.count}
          </span>
        ))}
      </div>
    </div>
  )
}

function CollectionCard({
  words,
  collection,
  active,
  daily,
  onDaily,
  onStart,
}: {
  words: Word[]
  collection: Collection
  active: boolean
  daily: number
  onDaily: (n: number) => void
  onStart: () => void
}) {
  const p = progressIn(words, collection.id, daily)
  const empty = p.total === 0

  return (
    <Card
      className={cn(
        hueClass(collection.hue),
        'ring-hairline gap-0 rounded-[26px] p-[18px]',
        active && 'edge-hue bloom-hue border',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-hue lit-hue text-[25px] leading-tight font-normal">
            {collection.name}
          </h2>
          <p className="text-fg-muted mt-1.5 text-[12px] leading-relaxed">{collection.blurb}</p>
        </div>
        {active && (
          <HueChip className="shrink-0">
            <Check className="size-2.5" strokeWidth={3} /> Active
          </HueChip>
        )}
      </div>

      {empty ? (
        <p className="text-fg-faint mt-4 text-[12px] leading-relaxed">
          Nothing in here yet. Words you add from your own reading land in this one.
        </p>
      ) : (
        <>
          {/* how far in you are */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-data text-fg-muted text-[10px] tracking-[0.1em] uppercase">
                {p.mastered} of {p.total} mastered
              </span>
              <span className="font-data text-hue text-[10px]">{p.pct}%</span>
            </div>
            <Progress
              value={p.pct}
              className="bg-sunken mt-2 h-1.5 [&>*]:bg-hue"
              aria-label={`${collection.name} progress`}
            />
          </div>

          <div className="border-hairline mt-4 border-t pt-4">
            <TierMix words={words} collection={collection.id} />
          </div>

          {/* the second decision: how much a day */}
          <div className="border-hairline mt-4 border-t pt-4">
            <Eyebrow className="mb-2.5">Words a day</Eyebrow>
            <div className="flex items-center gap-3">
              <ToggleGroup
                type="single"
                value={String(daily)}
                onValueChange={(v) => v && onDaily(Number(v))}
                aria-label="Words a day"
                className="gap-1.5"
              >
                {DAILY_RATES.map((n) => (
                  <ToggleGroupItem
                    key={n}
                    value={String(n)}
                    className={cn(
                      'spring press font-data h-auto shrink-0 border px-3 py-1.5 text-[12px]',
                      'data-[state=off]:border-rule data-[state=off]:text-fg-muted data-[state=off]:rounded-[10px] data-[state=off]:bg-transparent',
                      'data-[state=on]:tint-hue data-[state=on]:hover:tint-hue',
                      'data-[state=on]:text-hue data-[state=on]:hover:text-hue',
                      'data-[state=on]:border-hue data-[state=on]:rounded-[18px]',
                    )}
                  >
                    {n}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <span className="text-fg-muted text-[11.5px] leading-snug">
                {p.days} {p.days === 1 ? 'day' : 'days'} to finish
              </span>
            </div>
          </div>
        </>
      )}

      <Button
        onClick={onStart}
        disabled={empty}
        className={cn(
          'press mt-[18px] h-auto w-full justify-between rounded-[20px] px-4 py-3.5 disabled:opacity-40 disabled:shadow-none',
          active
            ? 'bg-accent text-accent-fg glow-accent'
            : 'bg-raised text-fg border-control hover:bg-sunken border',
        )}
      >
        <span className="text-[14.5px] font-semibold">
          {empty ? 'Nothing to start' : active ? 'Continue' : 'Start this collection'}
        </span>
        {!empty && <ArrowRight className="size-4" />}
      </Button>
    </Card>
  )
}

export function Home({
  words,
  collections,
  active,
  daily,
  dayNumber,
  onDaily,
  onStart,
}: {
  words: Word[]
  collections: Collection[]
  active: string | null
  daily: number
  /** when the active collection was started; null before any journey */
  /** which sitting of the journey is next, or null before one is started */
  dayNumber: number | null
  onDaily: (n: number) => void
  onStart: (collection: string, daily: number) => void
}) {
  /* the rate being edited belongs to whichever card you are touching, so
     an unstarted collection can be tuned before you commit to it */
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, number>>({})

  const rateFor = (c: Collection) =>
    c.id === active && editing !== c.id ? daily : (draft[c.id] ?? c.daily)

  return (
    <div className="pt-1">
      <header className="px-5">
        <Eyebrow>
          {active === null || dayNumber === null ? 'Pick a collection' : `Day ${dayNumber}`}
        </Eyebrow>
        <h1 className="font-display text-fg mt-2.5 text-4xl leading-[1.05] font-normal tracking-[-0.02em]">
          {active === null ? (
            <>
              What are you
              <br />
              learning?
            </>
          ) : (
            <>
              Your
              <br />
              collections
            </>
          )}
        </h1>
        <p className="text-fg-2 mt-2.5 max-w-[300px] text-[13px] leading-relaxed">
          A collection is a list you commit to. Pick one and how much of it you want a day, and
          Today serves you that much until it is done.
        </p>
      </header>

      <div className="mt-5 flex flex-col gap-3 px-5">
        {collections.map((c) => (
          <CollectionCard
            key={c.id}
            words={words}
            collection={c}
            active={c.id === active}
            daily={rateFor(c)}
            onDaily={(n) => {
              setEditing(c.id)
              setDraft((d) => ({ ...d, [c.id]: n }))
              if (c.id === active) onDaily(n)
            }}
            /* the rate is settled here rather than in a separate call, so a
               collection you have not committed to never writes anything */
            onStart={() => onStart(c.id, rateFor(c))}
          />
        ))}
      </div>
    </div>
  )
}
