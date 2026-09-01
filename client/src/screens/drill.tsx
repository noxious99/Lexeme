import { useState } from 'react'
import { ArrowLeft, Check, ChevronLeft, PenLine, Volume2, VolumeX } from 'lucide-react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { HueChip } from '@/components/lexeme/hue-chip'
import { RootSplit } from '@/components/lexeme/root-split'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { type Collection, type Word, collectionOf, hueOf, posOf, sensesOf } from '@/lib/words'
import { hueClass, roleClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

export type Grade = 'miss' | 'hard' | 'good' | 'easy'
export type Written = { text: string; grade: Grade }

/* The four grades are ordered by how soon the word comes back. Missing one
   is lamplight, the same colour as merely being due — nothing on this
   screen is allowed to turn red. */
const GRADES = [
  { id: 'miss', label: 'Missed', sub: 'today', role: 'learn' },
  { id: 'hard', label: 'Hard', sub: '2d', role: 'learn' },
  { id: 'good', label: 'Got it', sub: '9d', role: 'know' },
  { id: 'easy', label: 'Easy', sub: '3w', role: 'know' },
] as const

const PROMPTS = ['Difference from cursory?', 'Use it about lab work', 'Give me a hook']

const ASKED_ANSWER =
  'Cursory is about speed: a quick pass that skims. Desultory is about direction: attention that wanders off and comes back somewhere else. A cursory reader finishes the chapter fast. A desultory reader never finishes it.'

export function Drill({
  card,
  collections,
  mine,
  position,
  total,
  finishing,
  onLeave,
  onCompose,
  onNext,
  given,
  canGoBack,
  onBack,
  onResume,
  behind,
}: {
  card: Word
  collections: Collection[]
  mine: Written | null
  position: number
  total: number
  /** the day being finished off, when this is an earlier sitting rather
      than the one in hand */
  finishing?: number
  onLeave: () => void
  onCompose: () => void
  onNext: (grade: Grade) => void
  /** the grade already given to this card, if it has been answered */
  given?: Grade
  canGoBack: boolean
  onBack: () => void
  /** set when looking back; returns to where the drill had got to */
  onResume?: () => void
  /** how many cards ahead the drill had reached */
  behind: number
}) {
  /* A new word arrives face down. The shell keys this component on the
     word, so every one of these starts fresh without an effect. */
  /* A card you have already answered opens face up: you came back to read
     it, not to be tested on it again. */
  const [shown, setShown] = useState(Boolean(given))
  /* Playback fails often enough — a dead recording, a browser that refuses
     to autoplay — that swallowing the error leaves the learner tapping a
     button that does nothing. Say so instead. */
  const [sound, setSound] = useState<'idle' | 'loading' | 'playing' | 'failed'>('idle')
  const [manual, setManual] = useState<Grade | null>(null)
  const [asked, setAsked] = useState(false)

  /** Plays the recording, and admits it when there is nothing to play. */
  async function say() {
    if (!card.audio) return
    setSound('loading')
    const audio = new Audio(card.audio)
    audio.addEventListener('ended', () => setSound('idle'))
    audio.addEventListener('error', () => setSound('failed'))
    try {
      await audio.play()
      setSound('playing')
    } catch {
      /* a rejected play() is usually the browser's autoplay policy or a
         file that never arrived; either way the learner should be told */
      setSound('failed')
    }
  }

  /* the checker proposes a grade; tapping one overrules it */
  const grade = manual ?? given ?? mine?.grade ?? null
  const hue = hueOf(card)

  return (
    <div className={cn(hueClass(hue), 'relative min-h-full pt-1')}>
      {/* Finishing an earlier day looks like the drill it is, but it should
          never be mistaken for today's — hence the standing label. */}
      {finishing !== undefined && (
        <div className="tint-orpiment edge-orpiment mx-5 mb-2 rounded-full border px-3 py-1">
          <p className="font-data text-orpiment text-center text-[10px] uppercase tracking-[0.14em]">
            Finishing day {finishing}
          </p>
        </div>
      )}
      {/* session progress */}
      <div className="flex items-center gap-3 px-5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onLeave}
          aria-label="Leave the session"
          className="press -ml-2 size-[34px] shrink-0 rounded-full"
        >
          <ArrowLeft className="text-fg-2 size-[18px]" />
        </Button>
        <div className="flex flex-1 gap-[2.5px]">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full',
                i < position && 'bg-verdigris glow-verdigris',
                i === position && 'bg-accent glow-accent',
                i > position && 'bg-sunken',
              )}
            />
          ))}
        </div>
        <span className="font-data text-fg-muted shrink-0 text-[10.5px]">
          {position + 1}/{total}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Previous word"
          className="press size-[30px] shrink-0 rounded-full disabled:opacity-25"
        >
          <ChevronLeft className="text-fg-2 size-4" />
        </Button>
      </div>

      {/* Looking back is a distinct state, and saying so is what stops it
          feeling like the drill lost your place. */}
      {onResume && (
        <div className="px-5 pt-3">
          <button
            type="button"
            onClick={onResume}
            className="press tap hue-woad tint-hue edge-hue flex w-full cursor-pointer items-center justify-between rounded-[14px] border px-3.5 py-2"
          >
            <span className="text-fg-2 text-[11.5px]">
              Looking back{behind > 0 ? ` · ${behind} ahead of here` : ''}
            </span>
            <span className="text-hue font-data text-[10px] tracking-[0.07em] uppercase">
              Back to where I was
            </span>
          </button>
        </div>
      )}

      {/* the card */}
      <div className="px-5 pt-5">
        <Card className="bloom-hue ring-hairline gap-0 rounded-[28px] p-[22px]">
          <div className="mb-[18px] flex flex-wrap gap-1.5">
            {collectionOf(collections, card) && (
              <HueChip>{collectionOf(collections, card)!.name}</HueChip>
            )}
            <HueChip role="learn">Learning · seen 3&times;</HueChip>
          </div>

          <h2 className="font-display text-hue lit-hue m-0 text-[46px] leading-none font-normal tracking-[-0.02em]">
            {card.word}
          </h2>
          <div className="mt-[11px] flex flex-wrap items-center gap-x-3 gap-y-1">
            {card.ipa && <span className="font-data text-fg-muted text-xs">{card.ipa}</span>}
            {card.audio && (
              <button
                type="button"
                onClick={() => void say()}
                disabled={sound === 'loading'}
                aria-label={
                  sound === 'failed' ? `No recording available for ${card.word}` : `Hear ${card.word}`
                }
                title={sound === 'failed' ? 'That recording could not be played' : undefined}
                className={cn(
                  'press tap grid size-6 shrink-0 place-items-center rounded-full border',
                  sound === 'failed'
                    ? 'hue-learn tint-hue edge-hue text-hue'
                    : 'tint-hue edge-hue text-hue',
                  sound === 'playing' && 'glow-hue',
                )}
              >
                {sound === 'loading' ? (
                  <span className="morph bg-hue block size-2" />
                ) : sound === 'failed' ? (
                  <VolumeX className="size-3" />
                ) : (
                  <Volume2 className="size-3" />
                )}
              </button>
            )}
            <span className="font-display text-fg-muted text-[13px] italic">{posOf(card)}</span>
          </div>

          {!shown ? (
            <div className="mt-[26px]">
              <Button
                onClick={() => setShown(true)}
                className="press bg-accent text-accent-fg glow-accent h-auto w-full rounded-[18px] py-3.5 text-[14.5px] font-semibold"
              >
                Show the entry
              </Button>
              <p className="text-fg-muted mt-[11px] text-[11.5px] leading-relaxed">
                Say it out loud first. The effort is what makes it stick.
              </p>
            </div>
          ) : (
            <div className="rise">
              {/* senses */}
              <div className="border-hairline mt-[22px] border-t pt-[18px]">
                {sensesOf(card).map((s, i) => (
                  <div key={s} className={cn('flex gap-[11px]', i > 0 && 'mt-[11px]')}>
                    <span className="font-data text-accent mt-1 shrink-0 text-[11px]">{i + 1}</span>
                    <span className="font-display text-fg-2 text-[16.5px] leading-[1.42]">{s}</span>
                  </div>
                ))}
                {card.example && (
                  <p className="font-display text-fg-muted edge-hue mt-4 border-l-2 pl-3.5 text-[14.5px] leading-relaxed italic">
                    {card.example}
                  </p>
                )}
              </div>

              {/* SIGNATURE — the root split. Only the words somebody has
                  actually written up have one; an imported word arrives with
                  a definition and a sentence and nothing else, and the card
                  should not pretend otherwise. */}
              {card.hasEtymology && (
                <div className="border-hairline mt-[22px] border-t pt-[18px]">
                  <Eyebrow className="mb-4">Where it comes from</Eyebrow>
                  {card.morphs.length > 0 && <RootSplit morphs={card.morphs} />}
                  <p className={cn('text-fg-2 text-[12.5px] leading-relaxed', card.morphs.length > 0 && 'mt-[18px]')}>
                    {card.origin}
                  </p>
                  {card.family.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-data text-fg-faint mr-0.5 text-[9.5px] tracking-[0.1em] uppercase">
                        Same root
                      </span>
                      {card.family.map((f) => (
                        <button
                          key={f}
                          type="button"
                          className="press tap tint-hue edge-hue text-hue cursor-pointer rounded-full border px-[11px] py-[5px] text-xs font-medium"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ask — the one place a model speaks unprompted, and it says so */}
              <div className="tint-woad edge-woad mt-[18px] rounded-[18px] border p-[15px]">
                <div className="flex items-center justify-between gap-2.5">
                  <span className="font-data text-woad text-[9.5px] tracking-[0.14em] uppercase">
                    Ask about this word
                  </span>
                  <span className="font-data text-fg-muted text-[9px]">WRITTEN BY AI</span>
                </div>
                {!asked ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setAsked(true)}
                        className="press tap bg-raised border-control text-fg cursor-pointer rounded-full border px-3 py-[7px] text-[11.5px] font-medium"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="fade mt-[11px]">
                    <p className="font-display text-fg-2 m-0 text-[14.5px] leading-relaxed">
                      {ASKED_ANSWER}
                    </p>
                    <button
                      type="button"
                      onClick={() => setAsked(false)}
                      className="press tap text-woad mt-[11px] cursor-pointer border-none bg-transparent py-[5px] text-[11.5px] font-medium"
                    >
                      Ask something else
                    </button>
                  </div>
                )}
              </div>

              {/* production practice. Recognising a word is the easy half;
                  this is the half that tells you whether you own it. */}
              {!mine ? (
                <button
                  type="button"
                  onClick={onCompose}
                  className="press tap tint-hue edge-hue mt-3 flex w-full cursor-pointer items-center gap-[13px] rounded-[18px] border border-dashed px-4 py-[15px] text-left"
                >
                  <span className="bg-surface edge-hue grid size-[34px] shrink-0 place-items-center rounded-full border">
                    <PenLine className="text-hue size-[15px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="text-fg block text-sm font-semibold">Now write your own</span>
                    <span className="text-fg-muted mt-[3px] block text-[11.5px] leading-snug">
                      One sentence, checked for sense, fit and idiom
                    </span>
                  </span>
                </button>
              ) : (
                <div className="rise tint-hue edge-hue mt-3 rounded-[18px] border p-[15px]">
                  <div className="flex items-center justify-between gap-2.5">
                    <Eyebrow>Your sentence</Eyebrow>
                    <button
                      type="button"
                      onClick={onCompose}
                      className="press tap text-hue cursor-pointer border-none bg-transparent p-0 text-[11.5px] font-medium"
                    >
                      Rewrite
                    </button>
                  </div>
                  <p className="font-display text-fg-2 mt-[9px] mb-0 text-[15.5px] leading-relaxed">
                    {mine.text}
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* grade bar — shape carries the choice, so the chosen one relaxes
          open and takes the room from the other three */}
      {shown && (
        <div className="rise px-5 pt-[18px]">
          <Eyebrow className="mb-2.5">
            {given
              ? 'You said this · tap to change it'
              : mine
                ? 'Suggested from your sentence · tap to change'
                : 'How did that go?'}
          </Eyebrow>
          <div className="flex gap-1.5">
            {GRADES.map((g) => {
              const on = grade === g.id
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setManual(g.id)}
                  aria-pressed={on}
                  className={cn(
                    roleClass(g.role),
                    'spring press tap cursor-pointer border-[1.5px] px-1 py-[13px]',
                    on
                      ? 'tint-hue border-hue text-hue glow-hue flex-[1.6] rounded-[22px]'
                      : 'border-rule text-fg-2 flex-1 rounded-xl bg-transparent',
                  )}
                >
                  <div className="text-[12.5px] font-semibold">{g.label}</div>
                  <div className="font-data mt-[3px] text-[9.5px] opacity-70">{g.sub}</div>
                </button>
              )
            })}
          </div>
          {grade && (
            <Button
              onClick={() => onNext(grade)}
              className="rise press bg-accent text-accent-fg glow-accent mt-3 h-auto w-full gap-2 rounded-[20px] py-[15px] text-[15px] font-semibold"
            >
              {given ? 'Keep going' : 'Next word'} <Check className="size-4" strokeWidth={3} />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
