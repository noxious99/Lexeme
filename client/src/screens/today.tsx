import type * as React from 'react'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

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
  dayWords,
  dueIn,
  findWord,
  hueOf,
  dateLine,
  minutesFor,
} from '@/lib/words'
import type { Session } from '@/lib/store'
import { hueClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* ============================================================
   TODAY

   One hero, one loud button, two quiet lists. The hero is the wall: the
   words you are actually carrying — everything you have started, plus
   what is queued for today. Not the whole collection; 431 words is not a
   wall, it is a page of text.

   Size is mastery, hue is tier. Picking a tier dims the rest rather than
   removing it — you want to see the tier's shape inside the whole — but
   every number on the screen follows the filter.
   ============================================================ */

/** "yesterday" / "on 26 Aug" — for the carry-over line. */
export function Today({
  words,
  collections,
  roots,
  misses,
  collection,
  studySet,
  daily,
  session,
  dayNumber,
  served,
  past,
  onResume,
  onStart,
  onQuiz,
}: {
  words: Word[]
  collections: Collection[]
  roots: Root[]
  misses: Miss[]
  collection: string
  /** the collection plus your own words — what the day is drawn from */
  studySet: string[]
  /** words a day, as chosen on Home */
  daily: number
  /** today's sitting, if one has been started */
  session: Session | null
  /** which day of the journey today's words come from, for the label */
  dayNumber: number
  /** every word already handed out, so the day's words are the next ones */
  served: ReadonlySet<string>
  /** the sittings behind this one, newest first */
  past: Session[]
  /** open an earlier sitting to finish it off */
  onResume: (day: number) => void
  onStart: (tier: Tier | null) => void
  /** open the quiz over this sitting's words */
  onQuiz: () => void
}) {
  /* start on the tier today's sitting is using, so the screen matches what
     the button is about to continue */
  const [tier, setTier] = useState<Tier | null>((session?.tier ?? null) as Tier | null)
  /* collapsed by default — the day in hand is what Today is for */
  const [openPast, setOpenPast] = useState(false)
  const unfinishedCount = past.filter((s) => s.reviewed < s.planned).length

  const active = collections.find((c) => c.id === collection)
  const wall = carrying(words, studySet, tier, daily, served)
  const due = dueIn(words, studySet, tier)
  const today = dayWords(words, studySet, tier, daily, served)
  const tierName = tier === null ? null : TIERS[tier].name

  /* A sitting is only resumable in the queue it was started against, so
     changing the filter turns Continue back into Start. */
  const position = session?.position ?? 0
  const resuming =
    session !== null && position > 0 && tier === (session.tier ?? null) && position < today.length
  const finished =
    session !== null && tier === (session.tier ?? null) && position >= today.length && today.length > 0

  return (
    <div className="pt-1">
      <header className="px-5">
        <Eyebrow>
          {dateLine()} · day {dayNumber}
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

      {/* The days behind this one.

          A journey moves on whether or not a day was finished, so this is
          both the record and the only way back into one that was left
          part-way. Collapsed by default: it is a door, not the day's work. */}
      {past.length > 0 && (
        <div className="px-5 pt-3.5">
          <div className="hue-orpiment tint-hue edge-hue overflow-hidden rounded-2xl border">
            <button
              type="button"
              onClick={() => setOpenPast((o) => !o)}
              aria-expanded={openPast}
              className="tap flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left"
            >
              <span className="font-data text-hue lit-hue text-[10.5px] uppercase tracking-[0.14em]">
                Previous
              </span>
              <span className="text-fg-2 flex-1 text-[11.5px]">
                {unfinishedCount > 0
                  ? `${unfinishedCount} day${unfinishedCount === 1 ? '' : 's'} left part-way`
                  : `${past.length} day${past.length === 1 ? '' : 's'} behind you`}
              </span>
              <ChevronDown
                className={cn(
                  'text-fg-muted size-4 shrink-0 transition-transform duration-300',
                  openPast && 'rotate-180',
                )}
              />
            </button>

            {openPast && (
              <ul className="fade border-hairline border-t">
                {past.map((s) => {
                  /* what it set out to do, against what it got through */
                  const total = Math.max(s.planned, s.reviewed)
                  const left = Math.max(0, total - s.reviewed)
                  /* only a sitting that saved its queue can be walked again;
                     one that did not is still shown, just not offered */
                  const canReopen = (s.queued ?? s.planned) > s.reviewed
                  return (
                    <li
                      key={s.dayNumber}
                      className="border-hairline flex items-center gap-3 border-b px-3.5 py-2.5 last:border-b-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-fg text-[12.5px] font-medium">
                          Day {s.dayNumber}
                          <span className="text-fg-muted font-data ml-2 text-[10.5px]">
                            {s.reviewed} of {total}
                          </span>
                        </p>
                        <div className="bg-sunken mt-1.5 h-1 overflow-hidden rounded-full">
                          <div
                            className={cn(
                              'h-full rounded-full transition-[width] duration-500',
                              left === 0 ? 'bg-know glow-know' : 'bg-hue glow-hue',
                            )}
                            style={{
                              width: `${total ? (s.reviewed / total) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                      {left > 0 && canReopen ? (
                        <Button
                          onClick={() => onResume(s.dayNumber)}
                          className="press bg-raised text-fg border-control h-auto shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-medium"
                        >
                          {left} left
                        </Button>
                      ) : (
                        <span
                          className={cn(
                            'font-data shrink-0 text-[10.5px] uppercase tracking-[0.12em]',
                            left > 0 ? 'text-fg-faint' : 'text-know lit-know',
                          )}
                        >
                          {left > 0 ? `${left} missed` : 'Done'}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="pt-[18px]">
        <TierFilter words={words} collection={studySet} tier={tier} onChange={setTier} />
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
                  {countAtLevel(words, i, studySet, tier, daily, served)}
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
          disabled={today.length === 0 || finished}
          className="press bg-accent text-accent-fg glow-accent h-auto w-full justify-between rounded-[22px] px-5 py-4 disabled:opacity-40 disabled:shadow-none"
        >
          <span className="text-[15.5px] font-semibold">
            {today.length === 0
              ? 'Nothing left here'
              : finished
                ? "Today's words are done"
                : resuming
                  ? 'Continue the session'
                  : 'Start the session'}
          </span>
          <span className="font-data text-[11.5px] opacity-70">
            {today.length === 0
              ? 'ALL MASTERED'
              : finished
                ? `${session.held} HELD · ${session.slipped} SLIPPED`
                : resuming
                  ? `WORD ${position + 1} OF ${today.length}`
                  : `${today.length} WORDS · ~${minutesFor(today.length)} MIN`}
          </span>
        </Button>
      </div>

      {/* Once the day's words have been through the drill, the quiz is the
          harder half: recognising a word on a card is easier than choosing
          it in a sentence you have not seen. */}
      {/* Offered as soon as there is anything to be asked about, not only
          at the end of the queue: someone who has done six words should be
          able to test those six. */}
      {session && session.reviewed > 0 && (
        <div className="px-5 pt-3">
          <Button
            onClick={onQuiz}
            variant="outline"
            className="press hue-woad tint-hue edge-hue text-hue h-auto w-full justify-between rounded-[22px] border px-5 py-4"
          >
            <span className="text-[15px] font-semibold">
              {finished ? 'Take the quiz' : 'Quiz what you have done'}
            </span>
            <span className="font-data text-[11px] opacity-80">
              {session.reviewed} WORD{session.reviewed === 1 ? '' : 'S'} · GRE STYLE
            </span>
          </Button>
        </div>
      )}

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
