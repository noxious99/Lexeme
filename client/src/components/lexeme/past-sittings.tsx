import { useState } from 'react'
import { Check, ChevronDown, GraduationCap, Play } from 'lucide-react'

import type { Session } from '@/lib/store'
import { dateLabel } from '@/lib/words'
import { cn } from '@/lib/utils'

/* ============================================================
   The days behind this one.

   A journey moves on whether or not a day was finished, so an earlier
   sitting has to stay reachable — both to finish what was left and to be
   examined on what was learned. Two different things, so two buttons
   rather than one row that means whichever you guess.

   Collapsed by default. Today is for the day in hand; this is a door,
   and a door should not take up half the screen.
   ============================================================ */

/** What a sitting is offering. Derived once so the row and its buttons
    can never disagree about the state they are drawing. */
function stateOf(s: Session) {
  /* what it set out to do, against what it got through. `queued` is what
     it actually froze — fewer than planned for a sitting from before the
     queue was saved, and the only thing that can be walked again. */
  const total = Math.max(s.planned, s.reviewed)
  const left = Math.max(0, total - s.reviewed)
  const unstarted = (s.queued ?? s.planned) === 0
  return {
    total,
    left,
    unstarted,
    /* a sitting is quizzable on what was reviewed in it, so an untouched
       day has nothing to ask about yet */
    canQuiz: s.reviewed > 0,
    done: left === 0 && s.reviewed > 0,
  }
}

function Sitting({
  session,
  onResume,
  onQuiz,
}: {
  session: Session
  onResume: (day: number) => void
  onQuiz: (day: number) => void
}) {
  const { total, left, unstarted, canQuiz, done } = stateOf(session)
  const untouched = Math.max(0, total - session.held - session.slipped)

  return (
    <li className="border-hairline border-b px-3.5 py-3 last:border-b-0">
      <div className="flex items-baseline gap-2">
        <span className="text-fg text-[13.5px] font-medium">Day {session.dayNumber}</span>
        {done && (
          <span className="text-know font-data flex items-center gap-1 text-[9.5px] uppercase tracking-[0.12em]">
            <Check className="size-3" strokeWidth={3} />
            done
          </span>
        )}
        <span className="font-data text-fg-muted ml-auto shrink-0 text-[10px]">
          {dateLabel(session.day)} &middot; {session.reviewed} of {total}
        </span>
      </div>

      {/* held against slipped against untouched, at a glance. The same
          three-part bar the You screen uses, so a sitting reads the same
          wherever it is met. */}
      <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {session.held > 0 && (
          <div className="bg-know glow-know" style={{ flex: session.held }} aria-hidden />
        )}
        {session.slipped > 0 && (
          <div className="bg-learn glow-learn" style={{ flex: session.slipped }} aria-hidden />
        )}
        {untouched > 0 && <div className="bg-sunken" style={{ flex: untouched }} aria-hidden />}
      </div>

      <p className="font-data text-fg-faint mt-1.5 text-[9.5px] uppercase tracking-[0.1em]">
        {unstarted
          ? 'not started'
          : session.reviewed === 0
            ? `${total} waiting`
            : `${session.held} held · ${session.slipped} slipped${left ? ` · ${left} to go` : ''}`}
      </p>

      {(left > 0 || canQuiz) && (
        <div className="mt-2.5 flex gap-2">
          {left > 0 && (
            <button
              type="button"
              onClick={() => onResume(session.dayNumber)}
              className="press tap hue-orpiment tint-hue edge-hue text-hue flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border py-2 text-[12px] font-medium"
            >
              <Play className="size-3.5" strokeWidth={2.5} />
              {unstarted ? 'Start' : `Continue · ${left}`}
            </button>
          )}
          {canQuiz && (
            <button
              type="button"
              onClick={() => onQuiz(session.dayNumber)}
              className="press tap hue-woad tint-hue edge-hue text-hue flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border py-2 text-[12px] font-medium"
            >
              <GraduationCap className="size-3.5" strokeWidth={2.5} />
              Quiz · {session.reviewed}
            </button>
          )}
        </div>
      )}
    </li>
  )
}

export function PastSittings({
  sessions,
  onResume,
  onQuiz,
}: {
  sessions: Session[]
  onResume: (day: number) => void
  onQuiz: (day: number) => void
}) {
  const [open, setOpen] = useState(false)
  if (!sessions.length) return null

  const unfinished = sessions.filter((s) => stateOf(s).left > 0).length

  return (
    <div className="px-5 pt-3.5">
      <div className="bg-surface border-hairline overflow-hidden rounded-2xl border">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="tap flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left"
        >
          <span className="font-data text-fg-muted text-[10px] uppercase tracking-[0.16em]">
            Previous
          </span>
          <span className="text-fg-2 flex-1 text-[11.5px]">
            {sessions.length} day{sessions.length === 1 ? '' : 's'}
            {unfinished > 0 && (
              <span className="text-orpiment lit-orpiment lit-dim">
                {' '}
                &middot; {unfinished} unfinished
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              'text-fg-muted size-4 shrink-0 transition-transform duration-300',
              open && 'rotate-180',
            )}
          />
        </button>

        {open && (
          <ul className="fade border-hairline scr max-h-[52vh] overflow-y-auto border-t">
            {sessions.map((s) => (
              <Sitting key={s.dayNumber} session={s} onResume={onResume} onQuiz={onQuiz} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
