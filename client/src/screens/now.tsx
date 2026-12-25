import { useMemo } from 'react'
import { Headphones, PencilLine } from 'lucide-react'

import { TimeDial } from '@/components/lexeme/time-dial'
import { type Pace, dueNow, planFor } from '@/lib/plan'
import { type Word, plural, shortDate } from '@/lib/words'

/* What there is to do, and one way to start. The learner sets the minutes;
   the line under the dial says what those minutes would hold. */

export function Now({
  words,
  now,
  pace,
  minutes,
  onMinutes,
  onBegin,
  onListen,
  onQuiz,
  onOpen,
  onSetDate,
}: {
  words: Word[]
  now: number
  pace: Pace
  minutes: number
  onMinutes: (m: number) => void
  onBegin: () => void
  onListen: () => void
  /** null until there is a sitting to be asked about */
  onQuiz: (() => void) | null
  onOpen: (id: string) => void
  onSetDate: () => void
}) {
  const due = useMemo(() => dueNow(words, now), [words, now])
  const plan = useMemo(() => planFor(words, minutes, now), [words, minutes, now])
  const met = words.length - pace.unmet
  const onPace = pace.minutes > 0 ? pace.minutes : null

  const holds = [
    plan.due > 0 && `brings back ${plural(plan.due, 'word')}`,
    plan.fresh > 0 && `${plan.due ? 'adds' : 'lights'} ${plural(plan.fresh, 'new one')}`,
    plan.ahead > 0 && `goes over ${plural(plan.ahead, 'word')} early`,
  ].filter(Boolean)

  return (
    <section className="sky-fade scroll fixed inset-x-0 bottom-0 z-10 max-h-[100dvh] overflow-y-auto px-6 pt-24 pb-[6.5rem] wide:inset-y-0 wide:left-28 wide:flex wide:w-[440px] wide:flex-col wide:justify-center wide:px-0 wide:py-10">
      <h1 className="font-word text-3xl font-medium tracking-[-0.015em] max-[380px]:text-2xl">
        {met === 0
          ? `${words.length} words, none of them lit yet.`
          : due.length === 0
            ? 'Nothing is fading right now.'
            : `${plural(due.length, 'word is', 'words are')} fading.`}
      </h1>

      {due.length > 0 && (
        <p className="text-ink-2 mt-3">
          {due.slice(0, 3).map((w, i) => (
            <span key={w.id}>
              {i > 0 && ', '}
              <button
                type="button"
                onClick={() => onOpen(w.id)}
                className="font-word text-ember text-base hover:underline"
              >
                {w.word}
              </button>
            </span>
          ))}
          {due.length > 3 ? ` and ${due.length - 3} more.` : '.'}
        </p>
      )}

      <div className="mt-6">
        <TimeDial minutes={minutes} onChange={onMinutes} pace={onPace} />
      </div>

      <button
        type="button"
        onClick={onBegin}
        disabled={plan.steps.length === 0}
        className="btn btn-moon mt-1 min-h-[60px] w-full text-lg"
      >
        Start {minutes} minutes
      </button>
      <p className="text-ink-2 mt-3 text-center">
        {holds.length ? `That ${holds.join(' and ')}.` : 'There is nothing to go over yet.'}
        {onPace !== null && onPace > minutes && (
          <>
            {' '}
            <button
              type="button"
              onClick={() => onMinutes(Math.min(45, onPace))}
              className="link"
            >
              {onPace > 45 ? '45, the most here,' : onPace} {onPace > 45 ? 'gets closest to' : 'keeps you on'} pace
            </button>
          </>
        )}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onListen} className="btn btn-line px-3">
          <Headphones className="size-[18px] shrink-0" /> Listen
        </button>
        <button
          type="button"
          onClick={onQuiz ?? undefined}
          disabled={!onQuiz}
          title={onQuiz ? undefined : 'Opens after your first sitting'}
          className="btn btn-line px-3 whitespace-nowrap"
        >
          <PencilLine className="size-[18px] shrink-0" /> Exam questions
        </button>
      </div>

      <p className="text-ink-3 mt-4 text-sm">
        {pace.daysLeft === null ? (
          <>
            <button type="button" onClick={onSetDate} className="link">
              Add your exam date
            </button>{' '}
            and the pace is worked out for you.
          </>
        ) : pace.daysLeft < 0 ? (
          <>
            Your exam date has passed.{' '}
            <button type="button" onClick={onSetDate} className="link">
              Set a new one
            </button>
          </>
        ) : pace.daysLeft === 0 ? (
          'Your GRE is today. Go gently, and good luck.'
        ) : pace.unmet === 0 ? (
          `Your GRE is in ${plural(pace.daysLeft, 'day')}, and you have met every word.`
        ) : (
          `Your GRE is in ${plural(pace.daysLeft, 'day')}. At ${plural(pace.perDay, 'new word')} a day you will have met them all by ${shortDate(pace.metBy)}.`
        )}
      </p>
    </section>
  )
}
