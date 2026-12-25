import type * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Undo2, X } from 'lucide-react'
import {
  AnimatePresence,
  type PanInfo,
  motion,
  useMotionValue,
  useTransform,
} from 'motion/react'

import { Blank, Lit, RootSplit, Say, Sound } from '@/components/lexeme/word-parts'
import { after } from '@/lib/memory'
import { COMES_BACK_AFTER, type Step, decoysFor, mixed } from '@/lib/plan'
import { type PracticeQuestion, grade as saveGrade, practiceFor, undoGrade } from '@/lib/store'
import { type Grade, type Word, findIn, inWords, plural, sensesOf } from '@/lib/words'
import { usePress } from '@/lib/use-press'
import { cn } from '@/lib/utils'

/* ============================================================
   A sitting.

   One card at a time, one thumb. A new word is guessed at from its sentence
   before it is explained, then asked for again a few cards later, and only
   that second time counts. A word that gets away comes round again before
   the end. An older word is asked for in a sentence, the way the exam does.

   A card you have turned over can be thrown: right if you knew it, left if
   you had lost it, down if you only just got there, up if it was instant.
   The same four are buttons and arrow keys. While it is moving, the card
   says when the word would come back, so the choice is never a guess.

   Every grade is saved as it is given. Leaving half way costs nothing.
   ============================================================ */

const GRADES: {
  id: Grade
  label: string
  key: string
  arrow: string
  x: number
  y: number
  good: boolean
}[] = [
  { id: 'miss', label: 'Lost it', key: 'ArrowLeft', arrow: '←', x: -1, y: 0, good: false },
  { id: 'hard', label: 'Barely', key: 'ArrowDown', arrow: '↓', x: 0, y: 1, good: false },
  { id: 'good', label: 'Knew it', key: 'ArrowRight', arrow: '→', x: 1, y: 0, good: true },
  { id: 'easy', label: 'Instantly', key: 'ArrowUp', arrow: '↑', x: 0, y: -1, good: true },
]
const gradeOf = (id: Grade) => GRADES.find((g) => g.id === id)!

/** How far a card is pulled before letting go counts. */
const THROW = 96

/** A lost word comes round at most this many times in one sitting. */
const MOST_REPEATS = 2

const SECONDS: Record<Step['kind'], number> = { meet: 34, recall: 10, use: 24 }

type Queue = { steps: Step[]; at: number }
type Past = Queue & { before: Word | null; first: boolean }

export type FlowResult = { words: { id: string; grade: Grade }[] }

export function Flow({
  steps,
  words,
  onLook,
  onFlare,
  onOpen,
  onLeave,
  onDone,
  covered,
}: {
  steps: Step[]
  words: Word[]
  /** the star the sky should be turned to */
  onLook: (id: string) => void
  onFlare: (id: string, good: boolean) => void
  /** a word just seen, to be practised with AI */
  onOpen: (id: string) => void
  onLeave: () => void
  onDone: (result: FlowResult) => void
  /** an entry is open on top, so the keyboard belongs to it */
  covered: boolean
}) {
  const [queue, setQueue] = useState<Queue>({ steps, at: 0 })
  const [past, setPast] = useState<Past[]>([])
  const [thrown, setThrown] = useState<Grade | null>(null)
  const [questions, setQuestions] = useState<Map<string, PracticeQuestion>>(new Map())
  const results = useRef(new Map<string, Grade>())
  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words])

  const step = queue.steps[queue.at]
  const word = step ? byId.get(step.id) : undefined

  /* the exam-style questions arrive while the first cards are being done */
  useEffect(() => {
    let gone = false
    void practiceFor(steps.filter((s) => s.kind === 'use').map((s) => s.id)).then((list) => {
      if (!gone) setQuestions(new Map(list.map((q) => [q.word, q])))
    })
    return () => {
      gone = true
    }
  }, [steps])

  /* let the last star answer before turning to the next one */
  const id = step?.id
  const began = queue.at > 0
  useEffect(() => {
    if (!id) return
    const t = setTimeout(() => onLook(id), began ? 480 : 0)
    return () => clearTimeout(t)
  }, [id, began, onLook])

  const move = useCallback(
    (given: Grade | null) => {
      if (!step || !word) return
      const next = [...queue.steps]
      const back = Math.min(next.length, queue.at + 1 + COMES_BACK_AFTER)
      if (step.kind === 'meet' && given === null) {
        next.splice(back, 0, { id: step.id, kind: 'recall', again: 0 })
      } else if (given === 'miss' && (step.again ?? 0) < MOST_REPEATS) {
        next.splice(back, 0, { id: step.id, kind: 'recall', again: (step.again ?? 0) + 1 })
      }

      const first = given !== null && !results.current.has(word.id)
      setPast((p) => [...p, { ...queue, before: given ? word : null, first }])
      setThrown(given)
      if (given) {
        if (first) results.current.set(word.id, given)
        saveGrade(word, given)
        onFlare(word.id, gradeOf(given).good)
      }
      if (queue.at + 1 >= next.length) {
        onDone({ words: [...results.current].map(([id, grade]) => ({ id, grade })) })
      } else {
        setQueue({ steps: next, at: queue.at + 1 })
      }
    },
    [step, word, queue, onDone, onFlare],
  )

  const undo = useCallback(() => {
    const last = past.at(-1)
    if (!last) return
    setPast(past.slice(0, -1))
    setThrown(null)
    setQueue({ steps: last.steps, at: last.at })
    if (last.before) {
      if (last.first) results.current.delete(last.before.id)
      void undoGrade(last.before)
    }
  }, [past])

  useEffect(() => {
    if (covered) return
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') onLeave()
      else if (e.key === 'z' || e.key === 'Backspace') undo()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [covered, undo, onLeave])

  if (!step || !word) return null

  const left = queue.steps.slice(queue.at).reduce((n, s) => n + SECONDS[s.kind], 0)
  const question = questions.get(word.id)
  const out = thrown ? gradeOf(thrown) : { x: 0, y: -0.4 }

  return (
    <div className="fixed inset-0 z-20 flex flex-col">
      <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onLeave} aria-label="Stop here" className="btn btn-icon">
          <X className="size-5" />
        </button>
        <div
          role="progressbar"
          aria-label="How far through"
          aria-valuemin={0}
          aria-valuemax={queue.steps.length}
          aria-valuenow={queue.at}
          className="bg-raised h-1 flex-1 overflow-hidden rounded-full"
        >
          <motion.div
            className="bg-moon h-full origin-left rounded-full"
            initial={false}
            animate={{ scaleX: queue.at / queue.steps.length }}
            transition={{ type: 'spring', stiffness: 200, damping: 30 }}
          />
        </div>
        <span className="text-ink-2 min-w-[4.5rem] text-right text-xs">
          {left < 60 ? 'nearly done' : `${Math.round(left / 60)} min left`}
        </span>
        <button
          type="button"
          onClick={undo}
          disabled={!past.length}
          aria-label="Undo the last card"
          className="btn btn-icon"
        >
          <Undo2 className="size-5" />
        </button>
      </header>

      {/* The card sits at the bottom, by the thumb, and is only as tall as
          what is on it. The star being asked about shines in the rest. */}
      <div className="h-[9dvh] shrink-0 short:h-0" />

      <div className="relative mx-auto min-h-0 w-full max-w-[540px] flex-1 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <AnimatePresence mode="popLayout" initial={false} custom={out}>
          <motion.div
            key={`${queue.at}-${step.id}`}
            className="flex h-full flex-col justify-end"
            custom={out}
            variants={{
              waiting: { opacity: 0, scale: 0.94, y: 18, x: 0 },
              here: { opacity: 1, scale: 1, y: 0, x: 0 },
              gone: (o: { x: number; y: number }) => ({
                opacity: 0,
                scale: 0.82,
                x: o.x * 520,
                y: o.y * 460,
                rotate: o.x * 14,
                pointerEvents: 'none',
              }),
            }}
            initial="waiting"
            animate="here"
            exit="gone"
            transition={{ type: 'spring', stiffness: 330, damping: 32, opacity: { duration: 0.22 } }}
          >
            {step.kind === 'meet' ? (
              <Meet word={word} words={words} onNext={move} onOpen={onOpen} covered={covered} />
            ) : step.kind === 'use' ? (
              <Use word={word} words={words} question={question} onNext={move} covered={covered} />
            ) : (
              <Recall
                word={word}
                again={step.again !== undefined && step.again > 0}
                onGrade={move}
                onOpen={onOpen}
                covered={covered}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

/* ---------- recall: the word on its own ---------- */

function Recall({
  word,
  again,
  onGrade,
  onOpen,
  covered,
}: {
  word: Word
  again: boolean
  onGrade: (g: Grade) => void
  onOpen: (id: string) => void
  covered: boolean
}) {
  const [shown, setShown] = useState(false)
  const [pull, setPull] = useState<Grade | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useTransform(x, [-260, 260], [-9, 9])

  /* what each grade would do, worked out before any is given */
  const returns = useMemo(
    () =>
      Object.fromEntries(
        GRADES.map((g) => [
          g.id,
          g.id === 'miss' ? 'in a minute' : inWords(after(word.memory, g.id).stability!),
        ]),
      ) as Record<Grade, string>,
    [word.memory],
  )

  useEffect(() => {
    if (covered) return
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (!shown && (e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow'))) {
        e.preventDefault()
        setShown(true)
        return
      }
      const g = GRADES.find((g) => g.key === e.key)
      if (shown && g) {
        e.preventDefault()
        onGrade(g.id)
      }
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [shown, covered, onGrade])

  const aimed = (i: PanInfo, reach: number): Grade | null => {
    const dx = i.offset.x + i.velocity.x * 0.12
    const dy = i.offset.y + i.velocity.y * 0.12
    if (Math.max(Math.abs(dx), Math.abs(dy)) < reach) return null
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'good' : 'miss'
    return dy > 0 ? 'hard' : 'easy'
  }

  const cue = word.mine || (shown ? word.example : '')
  const pulled = pull ? gradeOf(pull) : null

  return (
    <>
      <motion.div
        drag={shown}
        dragSnapToOrigin
        dragElastic={1}
        dragTransition={{ bounceStiffness: 420, bounceDamping: 30 }}
        style={{ x, y, rotate, touchAction: 'none' }}
        onDrag={(_, i) => setPull(aimed({ ...i, velocity: { x: 0, y: 0 } }, 36))}
        onDragEnd={(_, i) => {
          setPull(null)
          const g = aimed(i, THROW)
          if (g) onGrade(g)
        }}
        onClick={() => setShown(true)}
        className={cn(
          'bg-surface relative flex min-h-[15.5rem] flex-col overflow-hidden rounded-[28px] p-6 select-none max-[380px]:p-5',
          shown ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-word text-[clamp(2rem,10.5vw,3.25rem)] leading-none font-medium tracking-[-0.015em]">
            {word.word}
          </h1>
          <Say word={word} className="-mt-1 -mr-2" />
        </div>
        <Sound word={word} className="mt-2" />

        {!shown ? (
          <>
            {cue && (
              <p className="font-word text-ink-2 mt-6 text-lg">
                <Lit sentence={cue} word={word.word} />
                <span className="font-ui text-ink-3 mt-1 block text-xs">You wrote this</span>
              </p>
            )}
            <p className="text-ink-2 mt-auto pt-6">
              {again ? 'Once more. What does it mean?' : 'Say what it means, then turn it over.'}
            </p>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <p className="font-word mt-5 text-xl max-[380px]:text-lg">{sensesOf(word)[0]}</p>
            {cue && (
              <p className="font-word text-ink-2 mt-3 text-base">
                <Lit sentence={cue} word={word.word} />
              </p>
            )}
            {word.note && <p className="text-ink-2 mt-3 border-l-2 pl-3">{word.note}</p>}
            {word.morphs.length > 0 && (
              <div className="mt-auto pt-6 [@media(max-height:600px)]:hidden">
                <RootSplit morphs={word.morphs} small />
              </div>
            )}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onOpen(word.id)}
              className="link mt-5 self-start text-sm max-[380px]:mt-3"
            >
              Practice this word with AI
            </button>
          </motion.div>
        )}

        {/* what letting go here would mean */}
        {pulled && (
          <div
            className={cn(
              'text-dark pointer-events-none absolute inset-x-0 top-0 px-6 py-4 text-center text-base font-semibold',
              pulled.good ? 'bg-moon' : 'bg-ember',
            )}
          >
            {pulled.label}, back {returns[pulled.id]}
          </div>
        )}
      </motion.div>

      <div className="mt-3 h-[72px] short:h-14 shrink-0">
        {shown ? (
          <div className="grid h-full grid-cols-4 gap-2">
            {GRADES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onGrade(g.id)}
                className={cn(
                  'bg-surface hover:bg-raised flex flex-col items-center justify-center rounded-[16px] px-1 leading-tight transition-[background-color,scale] active:scale-95',
                  pull === g.id && 'bg-raised',
                )}
              >
                <span className={cn('font-semibold', g.good ? 'text-moon' : 'text-ember')}>
                  {g.label}
                </span>
                <span className="text-ink-2 mt-1 text-xs">
                  {returns[g.id]}
                  <Key>{g.arrow}</Key>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" onClick={() => setShown(true)} className="btn btn-moon w-full text-base">
            Turn it over <Key>space</Key>
          </button>
        )}
      </div>
    </>
  )
}

/* ---------- meet: a new word, guessed from its sentence ---------- */

function Meet({
  word,
  words,
  onNext,
  onOpen,
  covered,
}: {
  word: Word
  words: Word[]
  onNext: (g: Grade | null) => void
  onOpen: (id: string) => void
  covered: boolean
}) {
  const [picked, setPicked] = useState<string | null>(null)
  /* settled once: the list must not shuffle when a grade changes a word */
  const [options] = useState(() =>
    mixed([word, ...decoysFor(word, words, 2, 'meaning')], (w) => w.id, word.id),
  )
  const right = picked === word.id

  usePress(covered, (key) => {
    if (picked) {
      if (key === ' ' || key === 'Enter') onNext(null)
    } else {
      const o = options[Number(key) - 1]
      if (o) setPicked(o.id)
    }
  })

  return (
    <>
      <div className="bg-surface scroll flex min-h-0 flex-col overflow-y-auto rounded-[28px] p-6 max-[380px]:p-5 short:p-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-word text-[clamp(2rem,10.5vw,3.25rem)] leading-none font-medium tracking-[-0.015em]">
            {word.word}
          </h1>
          <Say word={word} className="-mt-1 -mr-2" />
        </div>
        <Sound word={word} className="mt-2" />
        {word.example && (
          <p className="font-word text-ink-2 mt-4 text-lg short:mt-2 short:text-base">
            <Lit sentence={word.example} word={word.word} />
          </p>
        )}

        {picked === null ? (
          <div className="mt-6 short:mt-3">
            <p className="text-ink-2 mb-3 short:mb-2">New to you. What would you guess it means?</p>
            <div className="flex flex-col gap-2">
              {options.map((o, i) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setPicked(o.id)}
                  className="border-control hover:bg-raised font-word rounded-[16px] border px-4 py-3 text-left text-base short:py-1.5 short:leading-snug transition-[background-color,scale] active:scale-[0.98]"
                >
                  {sensesOf(o)[0]}
                  <Key>{i + 1}</Key>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <p className={cn('mt-5 font-semibold', right ? 'text-moon' : 'text-ember')}>
              {right ? 'You read that right.' : 'Not quite. It means:'}
            </p>
            <p className="font-word mt-1 text-xl max-[380px]:text-lg">{sensesOf(word)[0]}</p>
            {word.morphs.length > 0 && (
              <div className="mt-6">
                <RootSplit morphs={word.morphs} small />
              </div>
            )}
            {word.origin && <p className="text-ink-2 mt-4">{word.origin}</p>}
            <button type="button" onClick={() => onOpen(word.id)} className="link mt-4 text-sm">
              Practice this word with AI
            </button>
          </motion.div>
        )}
      </div>

      <div className="mt-3 flex h-[72px] short:h-14 shrink-0 items-start gap-2">
        {picked === null ? (
          <button type="button" onClick={() => setPicked('')} className="btn btn-quiet w-full">
            No idea, just tell me
          </button>
        ) : (
          <>
            {right && (
              <button type="button" onClick={() => onNext('easy')} className="btn btn-line flex-1">
                I knew this one
              </button>
            )}
            <button type="button" onClick={() => onNext(null)} className="btn btn-moon flex-1 text-base">
              Next
            </button>
          </>
        )}
      </div>
    </>
  )
}

/* ---------- use: a sentence with a hole in it ---------- */

type Choice = { id: string; text: string; correct: boolean; why: string }

function Use({
  word,
  words,
  question,
  onNext,
  covered,
}: {
  word: Word
  words: Word[]
  question: PracticeQuestion | undefined
  onNext: (g: Grade) => void
  covered: boolean
}) {
  /* An exam-style question where there is one. Otherwise the word's own
     sentence, against words that mean something else entirely. Settled once,
     so a late question cannot replace the one being read. */
  const [asked] = useState(() => {
    if (question) {
      const [before, after = ''] = question.stem.split('___')
      return { before, after, pick: question.pick, options: question.options as Choice[] }
    }
    const gap = findIn(word.example, word.word)
    return {
      before: gap?.before ?? '',
      after: gap?.after ?? '',
      pick: 1,
      options: mixed([word, ...decoysFor(word, words, 3, 'use')], (w) => w.id, word.id + 'use').map(
        (w): Choice => ({
          id: w.id,
          text: w.word,
          correct: w.id === word.id,
          why: sensesOf(w)[0] ?? '',
        }),
      ),
    }
  })
  const [picked, setPicked] = useState<string[]>([])
  const marked = picked.length === asked.pick
  const right = marked && asked.options.every((o) => o.correct === picked.includes(o.id))

  const toggle = (id: string) => {
    if (marked) return
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  usePress(covered, (key) => {
    if (marked) {
      if (key === ' ' || key === 'Enter') onNext(right ? 'good' : 'miss')
    } else {
      const o = asked.options[Number(key) - 1]
      if (o) toggle(o.id)
    }
  })

  return (
    <>
      <div className="bg-surface scroll flex min-h-0 flex-col overflow-y-auto rounded-[28px] p-6 max-[380px]:p-5 short:p-4">
        <p className="font-word text-xl max-[380px]:text-lg">
          {asked.before}
          <Blank />
          {asked.after}
        </p>
        <p className="text-ink-2 mt-4 mb-3">
          {asked.pick === 2
            ? 'Pick the two that give the sentence the same meaning.'
            : 'Which word belongs here?'}
        </p>
        <Options options={asked.options} picked={picked} marked={marked} onPick={toggle} />
      </div>

      <div className="mt-3 flex h-[72px] short:h-14 shrink-0 items-start">
        {marked ? (
          <button
            type="button"
            onClick={() => onNext(right ? 'good' : 'miss')}
            className="btn btn-moon w-full text-base"
          >
            Next
          </button>
        ) : (
          <button type="button" onClick={() => onNext('miss')} className="btn btn-quiet w-full">
            Skip, I’ve lost this one
          </button>
        )}
      </div>
    </>
  )
}

/** The choices under a question. Shared with the quiz, which marks on the
    server and hands the answers in afterwards. */
export function Options({
  options,
  picked,
  marked,
  onPick,
}: {
  options: Choice[]
  picked: string[]
  marked: boolean
  onPick: (id: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {options.map((o, i) => {
        const chosen = picked.includes(o.id)
        const wrong = marked && chosen && !o.correct
        const answer = marked && o.correct
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(o.id)}
            aria-pressed={chosen}
            aria-disabled={marked}
            className={cn(
              'rounded-[16px] border px-4 py-3 text-left short:py-2 transition-[background-color,border-color,scale]',
              !marked && 'active:scale-[0.98]',
              !marked && !chosen && 'border-control hover:bg-raised',
              !marked && chosen && 'border-ink bg-raised',
              answer && 'border-moon',
              wrong && 'border-ember',
              marked && !answer && !wrong && 'border-line text-ink-3 cursor-default',
            )}
          >
            <span
              className={cn(
                'font-word block text-lg leading-snug',
                answer && 'text-moon',
                wrong && 'text-ember',
              )}
            >
              {o.text}
              {!marked && <Key>{i + 1}</Key>}
              {(answer || wrong) && (
                <span className="font-ui sr-only">{answer ? ' (right)' : ' (your answer, wrong)'}</span>
              )}
            </span>
            {(answer || wrong) && o.why && (
              <span className="text-ink-2 mt-1 block text-sm">{o.why}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** The key that does the same thing. Shown only where there is a keyboard. */
export const Key = ({ children }: { children: React.ReactNode }) => (
  <span aria-hidden className="key">
    {children}
  </span>
)

/* ---------- afterwards ---------- */

export function FlowEnd({
  result,
  words,
  onMore,
  onWrite,
  onOpen,
  onQuiz,
  onClose,
}: {
  result: FlowResult
  words: Word[]
  onMore: (() => void) | null
  onWrite: (id: string) => void
  onOpen: (id: string) => void
  /** null until the server has a day to ask about */
  onQuiz: (() => void) | null
  onClose: () => void
}) {
  const byId = new Map(words.map((w) => [w.id, w]))
  const done = result.words.flatMap((r) => {
    const w = byId.get(r.id)
    return w ? [{ word: w, good: gradeOf(r.grade).good }] : []
  })
  const held = done.filter((d) => d.good)
  const slipped = done.filter((d) => !d.good)
  /* the best word to write with is one that nearly got away */
  const write = slipped[0]?.word ?? held[0]?.word

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, type: 'spring', stiffness: 200, damping: 28 }}
      className="sky-fade scroll fixed inset-x-0 bottom-0 z-20 mx-auto max-h-[84dvh] w-full max-w-[540px] overflow-y-auto px-4 pt-20 wide:pt-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <h1 className="font-word px-2 text-2xl font-medium">
        {done.length === 0
          ? 'Nothing graded this time.'
          : slipped.length === 0
            ? `${plural(held.length, 'word')} burning bright.`
            : `${held.length} held, ${slipped.length} slipped.`}
      </h1>
      {slipped.length > 0 && (
        <p className="text-ink-2 mt-2 px-2">
          The ones that slipped come back first, starting later today.
        </p>
      )}

      {done.length > 0 && (
        <ul className="font-word mt-4 flex flex-wrap gap-x-4 gap-y-1 px-2 text-lg">
          {[...slipped, ...held].slice(0, 40).map((d) => (
            <li key={d.word.id}>
              <button
                type="button"
                onClick={() => onOpen(d.word.id)}
                className={cn('py-0.5 hover:underline', d.good ? 'text-moon' : 'text-ember')}
              >
                {d.word.word}
              </button>
            </li>
          ))}
        </ul>
      )}

      {write && (
        <button
          type="button"
          onClick={() => onWrite(write.id)}
          className="bg-surface hover:bg-raised mt-6 block w-full rounded-[28px] p-6 text-left transition-colors"
        >
          <span className="font-word block text-xl">
            Put <span className="text-moon">{write.word}</span> in a sentence of your own
          </span>
          <span className="text-ink-2 mt-1 block">
            What you write becomes its card next time.
          </span>
        </button>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onClose} className="btn btn-moon w-full text-base">
          Done
        </button>
        {onQuiz && done.length > 0 && (
          <button type="button" onClick={onQuiz} className="btn btn-line flex-1 px-3 whitespace-nowrap">
            Exam questions
          </button>
        )}
        {onMore && (
          <button type="button" onClick={onMore} className="btn btn-line flex-1 px-3 whitespace-nowrap">
            5 more minutes
          </button>
        )}
      </div>
    </motion.div>
  )
}
