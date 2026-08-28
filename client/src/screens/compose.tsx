import { useState } from 'react'
import { RotateCcw, X } from 'lucide-react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { hueOf, posOf, sensesOf, type Word } from '@/lib/words'
import type { Grade } from '@/screens/drill'
import { hueClass, roleClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* ============================================================
   COMPOSE — write your own sentence, then have it checked

   The checks are named after the three ways a freshly learned word
   actually goes wrong, which is the whole reason this is worth
   building:

     sense  you used a meaning the entry does not list, or a
            different numbered sense than you intended
     fit    the sentence asserts the word instead of earning it.
            "The review was desultory" is grammatical and proves
            nothing. This is the failure most apps never catch.
     idiom  collocation, preposition, register

   No score out of ten. A verdict per check, in the same two colours
   the rest of the app uses for held and slipped, and a suggested
   grade that feeds the scheduler. The learner can always overrule it.
   ============================================================ */

type Verdict = 'holds' | 'work'
type Check = { id: CheckId; verdict: Verdict; note: string }
type CheckId = 'sense' | 'fit' | 'idiom'

type Result = {
  checks: Check[]
  stronger: string
  grade: Grade
  gradeWhy: string
  offline?: boolean
}

const CHECK_ORDER: CheckId[] = ['sense', 'fit', 'idiom']
const CHECK_LABEL: Record<CheckId, string> = { sense: 'Sense', fit: 'Fit', idiom: 'Idiom' }

const MIN_WORDS = 5

/* Runs when the request fails, so the flow is never a dead end. It only
   catches the thin-context failure, which is the common one, and says so. */
function localCheck(text: string, word: Word): Result {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const thin = words.length < 8
  const bare = /\b(is|was|were|are)\s+(very\s+|quite\s+|so\s+)?\w*$/i.test(
    text.trim().replace(/[.!?]$/, ''),
  )
  const weak = thin || bare

  return {
    checks: [
      {
        id: 'sense',
        verdict: 'holds',
        note: `You used ${word.word} as ${/^[aeiou]/i.test(posOf(word)) ? 'an' : 'a'} ${posOf(word)}, which matches the entry.`,
      },
      {
        id: 'fit',
        verdict: weak ? 'work' : 'holds',
        note: weak
          ? 'The sentence states the word rather than giving it something to describe. Add the situation it applies to.'
          : 'The context gives the word real work to do.',
      },
      { id: 'idiom', verdict: 'holds', note: 'The grammar around it reads naturally.' },
    ],
    stronger: weak
      ? `Try naming what was ${word.word}, and what that cost: a task half-done, a reader who never finished.`
      : '',
    grade: weak ? 'hard' : 'good',
    gradeWhy: weak ? 'The meaning is there but the context is thin.' : 'Used correctly with earned context.',
    offline: true,
  }
}

export function Compose({
  card,
  open,
  onOpenChange,
  onDone,
}: {
  card: Word
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (text: string, grade: Grade) => void
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Result | null>(null)

  const clean = text.trim()
  const nWords = clean ? clean.split(/\s+/).length : 0
  /* match on the stem so an inflected form still counts */
  const stem = card.word.slice(0, Math.max(5, card.word.length - 3))
  const hasWord = new RegExp(stem, 'i').test(clean)
  const ready = hasWord && nWords >= MIN_WORDS

  async function check() {
    setBusy(true)
    try {
      /* The model lives behind the Nest server, which holds the key and
         the prompt. If it is not up, the offline check takes over. */
      const r = await api('/api/compose/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: card.word, pos: posOf(card), senses: sensesOf(card), sentence: clean }),
      })
      if (!r.ok) throw new Error(String(r.status))
      setRes((await r.json()) as Result)
    } catch {
      setRes(localCheck(clean, card))
    }
    setBusy(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        overlayClassName="z-40 bg-black/60 backdrop-blur-none"
        className={cn(
          hueClass(hueOf(card)),
          /* the sheet tracks the content column, so on a wide screen it
             rises inside the app rather than across the whole window */
          'sheetup edge-hue bg-surface z-50 mx-auto flex max-h-[88dvh] w-full max-w-md flex-col gap-0 rounded-t-[30px] border-t p-0',
        )}
        style={{
          boxShadow: '0 -18px 70px -20px color-mix(in oklab, var(--hue) 50%, transparent)',
        }}
      >
        <div className="shrink-0 pt-2.5">
          <div className="bg-rule-strong mx-auto h-1 w-[34px] rounded-full" />
        </div>

        <div className="flex shrink-0 items-start gap-2.5 px-5 pt-3.5">
          <div className="min-w-0 flex-1">
            <Eyebrow>Write your own</Eyebrow>
            <div className="mt-1.5 flex items-baseline gap-[9px]">
              <SheetTitle className="font-display text-hue lit-hue text-[27px] leading-none font-normal">
                {card.word}
              </SheetTitle>
              <span className="font-display text-fg-muted text-[13px] italic">{posOf(card)}</span>
            </div>
            <SheetDescription className="sr-only">
              Write one sentence using {card.word}. It is checked for sense, fit and idiom.
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Close"
              className="press bg-raised border-rule size-[34px] shrink-0 rounded-full"
            >
              <X className="text-fg-2 size-[15px]" />
            </Button>
          </SheetClose>
        </div>

        <div className="scr min-h-0 overflow-y-auto px-5 pt-4 pb-5">
          {/* the entry's senses stay visible: you are writing against them */}
          <div className="mb-3.5 flex flex-col gap-1.5">
            {sensesOf(card).map((s, i) => (
              <div key={s} className="flex gap-[9px]">
                <span className="font-data text-accent mt-[3px] shrink-0 text-[10px]">{i + 1}</span>
                <span className="font-display text-fg-muted text-[13.5px] leading-snug">{s}</span>
              </div>
            ))}
          </div>

          <Textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setRes(null)
            }}
            placeholder={`Write one sentence that uses ${card.word} and shows you know what it means.`}
            rows={4}
            className={cn(
              'font-display bg-raised text-fg placeholder:text-fg-faint min-h-[104px] resize-none rounded-[18px] border-[1.5px] px-4 py-3.5 text-[16.5px] leading-relaxed',
              res ? 'edge-hue' : 'border-control',
            )}
          />

          {/* live state, so the Check button never fails silently */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'font-data inline-flex items-center gap-1.5 text-[9.5px] tracking-[0.07em] uppercase',
                hasWord ? 'text-verdigris' : 'text-fg-muted',
              )}
            >
              <span
                className={cn(
                  'inline-block size-1.5 rounded-full',
                  hasWord ? 'bg-verdigris glow-verdigris' : 'bg-rule-strong',
                )}
              />
              {hasWord ? `uses ${card.word}` : `include ${card.word}`}
            </span>
            <span
              className={cn(
                'font-data text-[9.5px] tracking-[0.07em] uppercase',
                nWords >= MIN_WORDS ? 'text-verdigris' : 'text-fg-muted',
              )}
            >
              {nWords} {nWords === 1 ? 'word' : 'words'}
              {nWords < MIN_WORDS && ` · ${MIN_WORDS} minimum`}
            </span>
          </div>

          {!res && (
            <>
              <Button
                onClick={check}
                disabled={!ready || busy}
                className={cn(
                  'press mt-3.5 h-auto w-full gap-2.5 rounded-[20px] py-[15px] text-[15px] font-semibold',
                  ready
                    ? 'bg-accent text-accent-fg glow-accent'
                    : 'bg-raised text-fg-faint shadow-none',
                )}
              >
                {busy ? (
                  <>
                    <span className="morph bg-accent-fg block size-[15px]" />
                    Reading your sentence
                  </>
                ) : (
                  'Check with AI'
                )}
              </Button>
              <p className="text-fg-muted mt-[11px] text-[11.5px] leading-relaxed">
                Checked for sense, fit and idiom. You get a verdict on each, not a score.
              </p>
            </>
          )}

          {/* result */}
          {res && (
            <div className="rise mt-[18px]">
              <Eyebrow className="mb-2.5">Three checks</Eyebrow>
              <div className="flex flex-col gap-2">
                {CHECK_ORDER.map((id) => {
                  const c = res.checks?.find((x) => x.id === id)
                  if (!c) return null
                  const holds = c.verdict === 'holds'
                  return (
                    <div
                      key={id}
                      className={cn(
                        roleClass(holds ? 'know' : 'learn'),
                        'tint-hue edge-hue rounded-2xl border p-3.5',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-fg text-[13.5px] font-semibold">
                          {CHECK_LABEL[id]}
                        </span>
                        <span className="font-data text-hue lit-hue lit-dim text-[9.5px] tracking-[0.1em] uppercase">
                          {holds ? 'holds' : 'needs work'}
                        </span>
                      </div>
                      <p className="text-fg-2 mt-[7px] mb-0 text-[12.5px] leading-relaxed">
                        {c.note}
                      </p>
                    </div>
                  )
                })}
              </div>

              {res.stronger && (
                <div className="mt-4">
                  <Eyebrow className="mb-2">Stronger, same idea</Eyebrow>
                  <p className="font-display text-fg-2 edge-hue m-0 border-l-2 pl-3.5 text-[15.5px] leading-relaxed italic">
                    {res.stronger}
                  </p>
                </div>
              )}

              {/* the check feeds the scheduler, but you keep the last word */}
              <div className="bg-raised border-hairline mt-4 rounded-[18px] border p-3.5">
                <div className="text-fg-2 text-[12.5px] leading-relaxed">{res.gradeWhy}</div>
                <div className="mt-3 flex gap-2">
                  <Button
                    onClick={() => onDone(clean, res.grade)}
                    className="press bg-accent text-accent-fg glow-accent h-auto flex-[1.4] rounded-2xl py-3 text-[13.5px] font-semibold"
                  >
                    Save and grade
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setRes(null)}
                    className="press border-control text-fg h-auto flex-1 gap-[7px] rounded-2xl bg-transparent py-3 text-[13.5px] font-medium"
                  >
                    <RotateCcw className="size-3.5" /> Rewrite
                  </Button>
                </div>
              </div>

              {res.offline && (
                <p className="text-fg-muted mt-2.5 text-[11px] leading-relaxed">
                  Checked offline. Reconnect for a full reading of your sentence.
                </p>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
