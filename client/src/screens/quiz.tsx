import type * as React from 'react'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

import { Blank } from '@/components/lexeme/word-parts'
import { type Marked, type Quiz, type QuizQuestion, answerQuestion, finishQuiz, startQuiz } from '@/lib/store'
import { usePress } from '@/lib/use-press'
import { plural } from '@/lib/words'
import { Options } from '@/screens/flow'

/* ============================================================
   Exam questions over one day's words, in the two formats the GRE uses.
   Completion takes one answer. Equivalence takes two, and half of a pair
   is wrong rather than half right, which is how the exam marks it.
   ============================================================ */

export function QuizScreen({ day, onLeave }: {
  /** null asks about every word met so far */
  day: number | null
  onLeave: () => void
}) {
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [marked, setMarked] = useState<Marked | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const [score, setScore] = useState(0)
  const [over, setOver] = useState(false)

  useEffect(() => {
    let gone = false
    void startQuiz(day).then((res) => {
      if (gone) return
      if ('error' in res) setError(res.error)
      else setQuiz(res)
    })
    return () => {
      gone = true
    }
  }, [day])

  const asking = over ? undefined : quiz?.questions[at]
  usePress(false, (key) => {
    if (key === 'Escape') return onLeave()
    if (!asking || state === 'busy') return
    if (key === ' ' || key === 'Enter') {
      if (marked) void next()
      else if (picked.length === asking.pick) void check()
    } else {
      const o = asking.options[Number(key) - 1]
      if (o) toggle(asking, o.id)
    }
  })

  if (error) {
    return (
      <Frame day={day} onLeave={onLeave}>
        <h1 className="font-word mt-[18dvh] text-2xl">No questions to ask yet.</h1>
        <p className="text-ink-2 mt-3">{error}</p>
        <button type="button" onClick={onLeave} className="btn btn-moon mt-6">
          Go back
        </button>
      </Frame>
    )
  }

  if (!quiz) {
    return (
      <Frame day={day} onLeave={onLeave}>
        <p className="text-ink-2 mt-[24dvh] flex items-center justify-center gap-3">
          <span className="waiting" /> Putting the questions together
        </p>
      </Frame>
    )
  }

  if (over) {
    return (
      <Frame day={day} onLeave={onLeave}>
        <h1 className="font-word mt-[18dvh] text-3xl font-medium">
          {score} of {quiz.total} right.
        </h1>
        <p className="text-ink-2 mt-3">
          {score === quiz.total
            ? 'You can pick these out under exam conditions.'
            : 'The ones you missed will come back in your next sitting.'}{' '}
          Take it again and the questions will be different where there are more to draw on.
        </p>
        <button type="button" onClick={onLeave} className="btn btn-moon mt-6 min-w-40 text-base">
          Done
        </button>
      </Frame>
    )
  }

  const question = quiz.questions[at]
  const last = at === quiz.questions.length - 1
  const [before, after = ''] = question.stem.split('___')

  function toggle(question: QuizQuestion, id: string) {
    if (marked) return
    setPicked((was) =>
      was.includes(id)
        ? was.filter((x) => x !== id)
        : question.pick === 1
          ? [id]
          : [...was, id].slice(-question.pick),
    )
  }

  async function check() {
    setState('busy')
    const res = await answerQuestion(quiz!.attempt, question.id, picked)
    if (res) {
      setMarked(res)
      setScore(res.progress.correct)
    }
    setState(res ? 'idle' : 'failed')
  }

  async function next() {
    if (last) {
      setState('busy')
      await finishQuiz(quiz!.attempt)
      setState('idle')
      setOver(true)
      return
    }
    setAt(at + 1)
    setPicked([])
    setMarked(null)
  }

  return (
    <Frame day={day} onLeave={onLeave} at={`${at + 1} of ${quiz.questions.length}`}>
      <div className="bg-surface rounded-[28px] p-6">
        <p className="font-word text-xl">
          {before}
          <Blank />
          {after}
        </p>
        <p className="text-ink-2 mt-4 mb-3">
          {question.pick === 2
            ? 'Pick the two that give the sentence the same meaning.'
            : 'Pick the word that belongs here.'}
        </p>
        <Options
          options={question.options.map((o) => ({
            ...o,
            correct: marked?.answer.includes(o.id) ?? false,
            why: marked?.why[o.id] ?? '',
          }))}
          picked={picked}
          marked={marked !== null}
          onPick={(id) => toggle(question, id)}
        />
      </div>
      <div className="sticky bottom-0 mt-3 pb-4">
        {marked ? (
          <button
            type="button"
            onClick={() => void next()}
            disabled={state === 'busy'}
            className="btn btn-moon w-full text-base"
          >
            {last ? 'Finish' : 'Next'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void check()}
            disabled={picked.length !== question.pick || state === 'busy'}
            className="btn btn-moon w-full text-base disabled:bg-raised disabled:text-ink-2 disabled:opacity-100"
          >
            {picked.length === question.pick
              ? 'Check'
              : `Pick ${plural(question.pick - picked.length, picked.length ? 'more word' : 'word')}`}
          </button>
        )}
        {state === 'failed' && (
          <p className="text-ember mt-2 text-center">That did not go through. Check it again.</p>
        )}
      </div>
    </Frame>
  )
}

function Frame({
  day,
  at,
  onLeave,
  children,
}: {
  day: number | null
  at?: string
  onLeave: () => void
  children: React.ReactNode
}) {
  return (
    <div className="scroll fixed inset-0 z-20 overflow-y-auto">
      <div className="mx-auto w-full max-w-[600px] px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" onClick={onLeave} aria-label="Leave the questions" className="btn btn-icon">
            <X className="size-5" />
          </button>
          <p className="text-ink-2 pr-3">
            {[day !== null && `Day ${day}`, at && `question ${at}`]
              .filter(Boolean)
              .join(', ')
              .replace(/^q/, 'Q')}
          </p>
        </div>
        {children}
      </div>
    </div>
  )
}
