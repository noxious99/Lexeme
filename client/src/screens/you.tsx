import { useState } from 'react'

import { Credentials } from '@/components/lexeme/credentials'
import type { Pace } from '@/lib/plan'
import {
  type Account,
  type Journey,
  type Session,
  claimAccount,
  signOut,
  startJourney,
  updateJourney,
} from '@/lib/store'
import { type Collection, LEVELS, type Word, dateFrom, dayString, plural, shortDate } from '@/lib/words'
import { cn } from '@/lib/utils'

const DAY_MS = 86_400_000
const RATES = [5, 10, 15, 24, 40]

/* Where you stand, what you have done, and the few things there are to set. */
export function You({
  account,
  journey,
  words,
  collections,
  sessions,
  pace,
  unsaved,
  onQuiz,
}: {
  account: Account
  journey: Journey
  words: Word[]
  collections: Collection[]
  sessions: Session[]
  pace: Pace
  unsaved: number
  onQuiz: (day: number) => void
}) {
  const [today] = useState(() => dayString(new Date(Date.now() + DAY_MS)))
  const shared = collections.filter((c) => !c.own)
  const sat = sessions.filter((s) => s.reviewed > 0 && s.collection === journey.collection)
  const counts = LEVELS.map((_, i) => words.filter((w) => w.mastery === i).length)

  return (
    <div className="relative z-10 mx-auto w-full max-w-[620px] px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-32 wide:pt-16">
      <h1 className="font-word text-3xl font-medium tracking-[-0.015em]">
        {plural(words.length - counts[0], 'word')} met, {counts[3]} holding.
      </h1>
      <Standing counts={counts} total={words.length} />

      <Section title="Your exam">
        <label htmlFor="exam" className="text-ink-2 mb-1.5 block">
          Date
        </label>
        <div className="flex gap-2">
          <input
            id="exam"
            type="date"
            min={today}
            value={journey.examOn ?? ''}
            onChange={(e) => void updateJourney({ examOn: e.target.value || null })}
            className="field"
          />
          {journey.examOn && (
            <button type="button" onClick={() => void updateJourney({ examOn: null })} className="btn btn-line">
              Clear
            </button>
          )}
        </div>
        {journey.examOn && pace.daysLeft !== null && pace.daysLeft > 0 ? (
          <p className="text-ink-2 mt-3">
            {plural(pace.perDay, 'new word')} a day until a week before.
          </p>
        ) : (
          <fieldset className="mt-5">
            <legend className="text-ink-2 mb-2">New words a day</legend>
            <div className="flex flex-wrap gap-2">
              {RATES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={journey.daily === n}
                  onClick={() => void updateJourney({ daily: n })}
                  className={cn('btn min-w-14 px-4', journey.daily === n ? 'btn-moon' : 'btn-line')}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {shared.length > 1 && (
          <div className="mt-5">
            <label htmlFor="list" className="text-ink-2 mb-1.5 block">
              Word list
            </label>
            <select
              id="list"
              value={journey.collection}
              onChange={(e) => {
                const c = shared.find((x) => x.id === e.target.value)
                if (c) void startJourney(c.id, c.daily)
              }}
              className="field"
            >
              {shared.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </Section>

      <Section title="Days so far">
        {sat.length === 0 ? (
          <p className="text-ink-2">
            Each day you sit down is kept here, and you can be examined on any of them.
          </p>
        ) : (
          <Days sessions={sat} onQuiz={onQuiz} />
        )}
      </Section>

      <Section title="Account">
        {unsaved > 0 && (
          <p className="text-ember mb-3">
            {plural(unsaved, 'answer')} not saved to the server yet. They are kept on this device
            and sent when it can be reached.
          </p>
        )}
        {account.type === 'GUEST' ? (
          <>
            <p className="text-ink-2 mb-4">
              You are {account.displayName ?? 'a guest'}. This browser remembers you, but no other
              one will until you add an email. Nothing you have learned is lost when you do.
            </p>
            <Credentials fresh action="Keep my progress" busyLabel="Saving it" onSubmit={claimAccount} />
          </>
        ) : (
          <p className="text-ink-2">Signed in as {account.email ?? account.displayName}.</p>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={unsaved > 0}
          className="btn btn-line mt-6"
        >
          Sign out
        </button>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 border-t pt-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** The whole list as one bar, from what is held to what is still to come. */
function Standing({ counts, total }: { counts: number[]; total: number }) {
  const shades = ['bg-raised', 'bg-moon/35', 'bg-moon/65', 'bg-moon']
  const order = [3, 2, 1, 0]
  return (
    <div className="mt-6">
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {order.map(
          (i) =>
            counts[i] > 0 && (
              <div key={i} className={shades[i]} style={{ width: `${(counts[i] / total) * 100}%`, minWidth: 6 }} />
            ),
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {order.map((i) => (
          <div key={i} className="flex items-baseline gap-2 sm:block">
            <dt className="text-ink-2 order-2 flex items-center gap-2 text-xs">
              <span className={cn('size-2 rounded-full', shades[i], i === 0 && 'bg-control')} />
              {LEVELS[i]}
            </dt>
            <dd className="font-word text-xl">{counts[i]}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const FIRST = 5

function Days({ sessions, onQuiz }: { sessions: Session[]; onQuiz: (day: number) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? sessions : sessions.slice(0, FIRST)
  return (
    <>
      <ul className="divide-y">
        {shown.map((s) => (
          <li key={s.dayNumber} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold">
                Day {s.dayNumber}
                <span className="text-ink-3 ml-2 font-normal">{shortDate(dateFrom(s.day))}</span>
              </p>
              <p className="text-ink-2">
                <span className="text-moon">{s.held} held</span>
                {s.slipped > 0 && (
                  <>
                    , <span className="text-ember">{s.slipped} slipped</span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuiz(s.dayNumber)}
              aria-label={`Exam questions on day ${s.dayNumber}`}
              className="btn btn-line min-h-[44px] shrink-0"
            >
              Test me
            </button>
          </li>
        ))}
      </ul>
      {sessions.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)} className="link mt-3">
          {all ? 'Show fewer' : `Show all ${sessions.length} days`}
        </button>
      )}
    </>
  )
}
