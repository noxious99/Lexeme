import type * as React from 'react'
import { useEffect, useState } from 'react'
import { ArrowLeft, Check, RotateCcw, X } from 'lucide-react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { HueChip } from '@/components/lexeme/hue-chip'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  type Marked,
  type Quiz,
  type QuizQuestion,
  answerQuestion,
  finishQuiz,
  startQuiz,
} from '@/lib/store'
import { cn } from '@/lib/utils'

/* ============================================================
   QUIZ

   A sitting's words, in the two formats the GRE actually uses. Completion
   takes one answer; equivalence takes two, and half of a pair is wrong
   rather than half right — which is how the real exam marks it.

   Answering is immediate and local to the question: you see what was right
   and, more usefully, what your own choice actually meant. Those lines were
   written when the question was, so nothing here waits on a model.
   ============================================================ */

type Phase = 'loading' | 'asking' | 'done' | 'failed'

export function QuizScreen({ dayNumber, onLeave }: { dayNumber: number; onLeave: () => void }) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState<string | null>(null)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [marked, setMarked] = useState<Marked | null>(null)
  const [busy, setBusy] = useState(false)
  const [score, setScore] = useState({ correct: 0, total: 0 })

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await startQuiz(dayNumber)
      if (cancelled) return
      if ('error' in res) {
        setError(res.error)
        setPhase('failed')
      } else {
        setQuiz(res)
        setScore({ correct: 0, total: res.total })
        setPhase('asking')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [dayNumber])

  const question: QuizQuestion | undefined = quiz?.questions[at]
  const ready = question ? picked.length === question.pick : false
  const last = quiz ? at === quiz.questions.length - 1 : false

  function toggle(id: string) {
    if (marked || !question) return
    setPicked((was) =>
      was.includes(id)
        ? was.filter((x) => x !== id)
        : /* completion replaces, equivalence collects up to two */
          question.pick === 1
          ? [id]
          : was.length < question.pick
            ? [...was, id]
            : [...was.slice(1), id],
    )
  }

  async function submit() {
    if (!quiz || !question || !ready || busy) return
    setBusy(true)
    const res = await answerQuestion(quiz.attempt, question.id, picked)
    if (res) {
      setMarked(res)
      setScore({ correct: res.progress.correct, total: res.progress.total })
    }
    setBusy(false)
  }

  async function next() {
    if (!quiz) return
    if (last) {
      setBusy(true)
      await finishQuiz(quiz.attempt)
      setBusy(false)
      setPhase('done')
      return
    }
    setAt((i) => i + 1)
    setPicked([])
    setMarked(null)
  }

  /* ---------- states before and after the questions ---------- */

  if (phase === 'loading') {
    return (
      <Shell onLeave={onLeave} dayNumber={dayNumber}>
        <div className="px-5 pt-12 text-center">
          <span className="morph bg-woad mx-auto block size-5" />
          <p className="text-fg-muted mt-4 text-[12.5px]">Putting the questions together.</p>
        </div>
      </Shell>
    )
  }

  if (phase === 'failed') {
    return (
      <Shell onLeave={onLeave} dayNumber={dayNumber}>
        <div className="px-5 pt-12 text-center">
          <p className="font-display text-fg text-[19px] leading-snug">No quiz yet.</p>
          <p className="text-fg-muted mx-auto mt-2.5 max-w-[280px] text-[12.5px] leading-relaxed">
            {error}
          </p>
          <Button
            onClick={onLeave}
            className="press bg-accent text-accent-fg glow-accent mt-5 h-auto rounded-[18px] px-5 py-3 text-sm font-semibold"
          >
            Back to today
          </Button>
        </div>
      </Shell>
    )
  }

  if (phase === 'done') {
    const pct = score.total ? Math.round((score.correct / score.total) * 100) : 0
    return (
      <Shell onLeave={onLeave} dayNumber={dayNumber}>
        <div className="px-5 pt-8">
          <Card className="ring-hairline hue-woad bloom-hue gap-0 rounded-[26px] p-6 text-center">
            <Eyebrow>Day {dayNumber} quiz</Eyebrow>
            <div className="font-display text-fg lit-woad mt-3 text-[46px] leading-none">
              {score.correct}
              <span className="text-fg-faint text-[24px]"> / {score.total}</span>
            </div>
            <p className="text-fg-2 mt-3 text-[13px] leading-relaxed">
              {pct === 100
                ? 'Every one. These are yours.'
                : pct >= 70
                  ? 'Solid. The ones you missed have been sent back to learning.'
                  : 'The ones you missed are back in the queue — that is what the queue is for.'}
            </p>
          </Card>

          <Button
            onClick={onLeave}
            className="press bg-accent text-accent-fg glow-accent mt-4 h-auto w-full rounded-[20px] py-3.5 text-[15px] font-semibold"
          >
            Done
          </Button>
          <p className="text-fg-faint mt-3 text-center text-[11.5px] leading-relaxed">
            Take it again whenever you like — the questions will be different ones.
          </p>
        </div>
      </Shell>
    )
  }

  if (!question || !quiz) return null

  return (
    <Shell onLeave={onLeave} dayNumber={dayNumber}>
      {/* how far through */}
      <div className="flex items-center gap-3 px-5 pt-1">
        <div className="flex flex-1 gap-[2.5px]">
          {quiz.questions.map((_q: QuizQuestion, i: number) => (
            <div
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full',
                i < at && 'bg-verdigris',
                i === at && 'bg-woad glow-woad',
                i > at && 'bg-sunken',
              )}
            />
          ))}
        </div>
      </div>

      <div className="px-5 pt-4">
        <Card className="ring-hairline gap-0 rounded-[26px] p-[22px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <HueChip hue="woad">Quiz</HueChip>
            {question.kind === 'EQUIVALENCE' && (
              <HueChip hue="logwood">Pick two that mean the same</HueChip>
            )}
          </div>

          <p className="font-display text-fg mt-4 text-[19px] leading-[1.45]">{question.stem}</p>

          <div className="mt-5 flex flex-col gap-2">
            {question.options.map((o) => {
              const chosen = picked.includes(o.id)
              const isAnswer = marked?.answer.includes(o.id) ?? false
              const wrongPick = Boolean(marked) && chosen && !isAnswer

              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => toggle(o.id)}
                  disabled={Boolean(marked)}
                  aria-pressed={chosen}
                  className={cn(
                    'spring press tap w-full rounded-[16px] border px-4 py-3 text-left',
                    !marked && !chosen && 'border-rule hover:bg-sunken bg-transparent',
                    !marked && chosen && 'hue-woad tint-hue border-hue',
                    /* after marking, the truth rather than the choice */
                    marked && isAnswer && 'hue-know tint-hue border-hue',
                    marked && wrongPick && 'hue-learn tint-hue border-hue',
                    marked && !isAnswer && !wrongPick && 'border-hairline opacity-50',
                  )}
                >
                  <span className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 grid size-[18px] shrink-0 place-items-center border',
                        question.pick === 1 ? 'rounded-full' : 'rounded-[6px]',
                        chosen || isAnswer ? 'border-hue' : 'border-control',
                        marked && isAnswer && 'bg-hue',
                        marked && wrongPick && 'bg-hue',
                      )}
                    >
                      {marked && isAnswer && (
                        <Check className="text-canvas size-3" strokeWidth={3} />
                      )}
                      {marked && wrongPick && <X className="text-canvas size-3" strokeWidth={3} />}
                      {!marked && chosen && <span className="bg-hue block size-2 rounded-full" />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block text-[14.5px]',
                          marked && (isAnswer || wrongPick) ? 'text-hue font-medium' : 'text-fg',
                        )}
                      >
                        {o.text}
                      </span>
                      {/* the line that does the teaching */}
                      {marked && (isAnswer || wrongPick) && marked.why[o.id] && (
                        <span className="text-fg-2 mt-1.5 block text-[12px] leading-relaxed">
                          {marked.why[o.id]}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          {marked && !marked.correct && marked.mastery !== null && (
            <p className="fade text-fg-muted mt-4 text-[11.5px] leading-relaxed">
              <span className="font-display text-orpiment">{question.headword}</span> goes back into
              the queue.
            </p>
          )}
        </Card>
      </div>

      {/* where you are, and the way on */}
      <div className="mt-4 flex items-center justify-between gap-3 px-5">
        <span className="font-data text-fg-muted text-[11px]">
          Question {at + 1} of {quiz.questions.length}
          {marked && ` · ${score.correct} right`}
        </span>

        {marked ? (
          <Button
            onClick={() => void next()}
            disabled={busy}
            className="press bg-accent text-accent-fg glow-accent h-auto rounded-[16px] px-5 py-2.5 text-[13.5px] font-semibold"
          >
            {last ? 'Finish' : 'Next'}
          </Button>
        ) : (
          <Button
            onClick={() => void submit()}
            disabled={!ready || busy}
            className="press bg-accent text-accent-fg glow-accent h-auto rounded-[16px] px-5 py-2.5 text-[13.5px] font-semibold disabled:opacity-40 disabled:shadow-none"
          >
            {question.pick === 2 && picked.length < 2
              ? `Pick ${2 - picked.length} more`
              : 'Check'}
          </Button>
        )}
      </div>
    </Shell>
  )
}

function Shell({
  dayNumber,
  onLeave,
  children,
}: {
  dayNumber: number
  onLeave: () => void
  children: React.ReactNode
}) {
  return (
    <div className="pt-1">
      <div className="flex items-center gap-3 px-5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onLeave}
          aria-label="Leave the quiz"
          className="press -ml-2 size-[34px] shrink-0 rounded-full"
        >
          <ArrowLeft className="text-fg-2 size-[18px]" />
        </Button>
        <Eyebrow>Day {dayNumber}</Eyebrow>
        <span className="flex-1" />
        <RotateCcw className="text-fg-faint size-3.5" />
      </div>
      {children}
    </div>
  )
}
