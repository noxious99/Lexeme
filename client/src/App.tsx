import type * as React from 'react'
import { useMemo, useState } from 'react'

import { AppShell } from '@/components/lexeme/app-shell'
import { BottomNav, type Screen } from '@/components/lexeme/bottom-nav'
import { Button } from '@/components/ui/button'
import {
  endSession,
  leaveResumed,
  openSession,
  startJourney,
  submitGrade,
  useStore,
  useLiveSession,
  useGiven,
  useQueue,
  usePastSessions,
  resumeSession,
  startPastSession,
  useResumed,
  useServed,
  useResumedGiven,
  useResumedQueue,
  useSessions,
} from '@/lib/store'
import { DEFAULT_DAILY, type Tier, dayOf, dayWords } from '@/lib/words'
import { Auth } from '@/screens/auth'
import { Compose } from '@/screens/compose'
import { Drill, type Grade, type Written } from '@/screens/drill'
import { Home } from '@/screens/home'
import { QuizScreen } from '@/screens/quiz'
import { Today } from '@/screens/today'
import { You } from '@/screens/you'

/* ============================================================
   Shell

   Four screens and one sheet. The sheet is a sibling of the screens
   rather than a child of one, because it covers the nav as well.

   Home is where a journey begins: which collection, and how many words a
   day. Both live here rather than inside a screen, because Today and
   Drill are downstream of the choice.

   The lists come from the store, which is empty until the API answers.
   Every screen is written to say so rather than to assume rows exist.
   ============================================================ */

function Notice({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div className="px-5 pt-10 text-center">
      <p className="font-display text-fg text-[21px] leading-snug">{title}</p>
      <p className="text-fg-muted mx-auto mt-2.5 max-w-[280px] text-[12.5px] leading-relaxed">
        {body}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export default function App() {
  /* everything the app is holding: whatever the API returned, plus any
     words added on You */
  const { account, journey, words, collections, roots, misses, loaded } = useStore()
  /* The sitting still inside its 24 hours. A lapsed one never resumes: the
     queue it counted against no longer exists. */
  const session = useLiveSession()
  const sessions = useSessions()
  /* an earlier day opened to be finished off, with its own frozen queue */
  const resumed = useResumed()
  const resumedQueue = useResumedQueue()
  const resumedGiven = useResumedGiven()
  /* the days behind this one, for the record and for finishing off */
  const past = usePastSessions()

  const [screen, setScreen] = useState<Screen>('home')
  /* the sitting a quiz is running over; null when no quiz is open */
  const [quizDay, setQuizDay] = useState<number | null>(null)

  /* The journey lives on the server, so a reload lands you back where you
     were rather than on "you haven't started a collection yet". */
  const collection = journey?.collection ?? null
  const daily = journey?.daily ?? DEFAULT_DAILY
  const startedAt = journey ? new Date(journey.startedAt) : null

  /* The session owns the tier and the position, and it is dated — which is
     what makes a reload resume today and a new day start fresh. */
  /* Which day of the journey the words come from. The live sitting knows
     its own number; without one, the next day is the one after the last
     sitting — the same arithmetic the server does when it opens one. So
     day 4 serves the fourth slice, not whatever is still unmastered. */
  const mySessions = sessions.filter((s) => s.collection === collection)
  const dayNumber = session?.dayNumber ?? Math.max(0, ...mySessions.map((s) => s.dayNumber)) + 1

  const tier = (session?.tier ?? null) as Tier | null
  const [mine, setMine] = useState<Written | null>(null)
  const [composing, setComposing] = useState(false)

  /* The sitting's frozen queue when one is open, otherwise what the day
     would hold if you started now. Walking the frozen copy is what stops a
     word being skipped when the one before it reaches mastered. */
  const frozen = useQueue()
  const liveGiven = useGiven()
  /* what has already been handed out, in any sitting — the day's words are
     the next ones after these, which no arithmetic on the day number can
     tell you once a rate has changed or a queue was not a clean slice */
  const served = useServed()
  /* Where the learner is looking, when that is not where they had got to.
     Progress stays at the furthest point reached, so stepping back to
     re-read a card does not undo the day. */
  const [looking, setLooking] = useState<number | null>(null)
  /* What a session is drawn from: the collection you are on, plus your own
     words — so a word you added is practised inside whatever journey you
     are running rather than waiting for a journey of its own. */
  const studySet = useMemo(
    () =>
      collection === null
        ? []
        : [collection, ...collections.filter((c) => c.own).map((c) => c.id)],
    [collection, collections],
  )

  const queue = useMemo(
    () =>
      session && frozen.length
        ? frozen
        : collection === null
          ? []
          : dayWords(words, studySet, tier, daily, served),
    [session, frozen, words, collection, studySet, tier, daily, served],
  )

  /* The drill walks one queue at a time: the day in hand, or an earlier
     sitting opened to be finished. Finishing an earlier day resumes at its
     first unanswered word rather than making you walk what you already did. */
  const drilling = resumed ? resumedQueue : queue
  const given = resumed ? resumedGiven : liveGiven
  const firstOpen = resumed
    ? Math.max(0, resumed.queue.findIndex((q) => !q.grade))
    : queue.length
      ? Math.min(session?.position ?? 0, queue.length - 1)
      : 0
  const reached = firstOpen
  const position = looking ?? reached
  const card = drilling.length ? drilling[position] : undefined
  const done = resumed
    ? resumed.queue.every((q) => q.grade)
    : Boolean(session && queue.length > 0 && session.position >= queue.length)

  function begin(id: string, rate: number) {
    /* startJourney keeps the day count when reopening the same collection */
    void startJourney(id, rate)
    setMine(null)
    setScreen('today')
  }

  function startSession(chosen: Tier | null) {
    setMine(null)
    setLooking(null)
    if (collection) {
      /* hand over the queue itself; the server keeps the order so grading
         a word to mastered cannot reindex what is still to come */
      const queued = dayWords(words, studySet, chosen, daily, served).map((w) => w.id)
      void openSession(collection, chosen, queued)
    }
    setScreen('drill')
  }

  function advance(grade: Grade) {
    setMine(null)
    if (!card) return
    /* an earlier day's grade belongs to that day's tally, not to today's */
    const day = resumed?.dayNumber
    /* re-grading an earlier card corrects it and returns you to where you
       were, rather than walking the rest of the sitting again */
    if (looking !== null) {
      void submitGrade(card, grade, tier, day)
      setLooking(looking + 1 <= reached ? looking + 1 : null)
      return
    }
    /* One call records the grade, moves the word's mastery and advances
       the sitting — so the tally can never claim more than was reviewed. */
    void submitGrade(card, grade, tier, day).then(() => {
      if (!resumed && collection && position + 1 >= drilling.length) void endSession(collection)
    })
  }

  /* Opens an earlier sitting to finish off, and drops straight into it.
     One that never froze a queue is given the next unmet words first —
     it never really started, so there is nothing else to open it on. */
  function resume(day: number) {
    setMine(null)
    setLooking(null)
    const sitting = past.find((s) => s.dayNumber === day)
    const opened =
      sitting && (sitting.queued ?? sitting.planned) === 0 && collection
        ? startPastSession(
            day,
            collection,
            sitting.tier,
            dayWords(words, studySet, sitting.tier as Tier | null, daily, served).map((w) => w.id),
          )
        : resumeSession(day)
    void opened.then((ok) => ok && setScreen('drill'))
  }

  function closeResumed() {
    leaveResumed()
    setLooking(null)
    setScreen('today')
  }

  const pickFirst = (
    <Notice
      title="You haven't started a collection yet."
      body="Pick one on Home and choose how much of it you want a day. Today fills up from there."
      action={
        <Button
          onClick={() => setScreen('home')}
          className="press bg-accent text-accent-fg glow-accent h-auto rounded-[18px] px-5 py-3 text-sm font-semibold"
        >
          Choose a collection
        </Button>
      }
    />
  )

  const noData = (
    <Notice
      title={loaded ? 'No collections yet.' : 'Waiting for the library.'}
      body={
        loaded
          ? 'The server has no collections to offer. Add a word on You and it starts one of your own.'
          : 'Nothing has arrived from the server yet. Words you add on You will still work.'
      }
    />
  )

  /* Nothing else exists until somebody is signed in — as a guest or
     otherwise — so this is a gate rather than a route. */
  if (!account) {
    return (
      <AppShell>
        <Auth />
      </AppShell>
    )
  }

  /* The quiz takes the whole screen and hides the nav: it is a sitting of
     its own, and a stray tap on Words mid-question loses your place. */
  if (quizDay !== null) {
    return (
      <AppShell>
        <QuizScreen dayNumber={quizDay} onLeave={() => setQuizDay(null)} />
      </AppShell>
    )
  }

  return (
    <AppShell nav={<BottomNav screen={screen} onNavigate={setScreen} />}>
      <div key={screen} className="fade">
        {screen === 'home' &&
          (collections.filter((c) => !c.own).length === 0 ? (
            noData
          ) : (
            <Home
              words={words}
              /* your own list is a place words live, not a journey to start */
              collections={collections.filter((c) => !c.own)}
              active={collection}
              daily={daily}
              dayNumber={collection === null ? null : dayNumber}
              /* only meaningful for the journey already in progress; an
                 uncommitted card keeps its rate locally until you start it */
              onDaily={(n) => void startJourney(collection ?? '', n)}
              onStart={begin}
            />
          ))}

        {screen === 'today' &&
          (collections.filter((c) => !c.own).length === 0 ? (
            noData
          ) : collection === null || !startedAt ? (
            pickFirst
          ) : (
            <Today
              words={words}
              collections={collections}
              roots={roots}
              misses={misses}
              collection={collection}
              studySet={studySet}
              daily={daily}
              session={session}
              dayNumber={dayNumber}
              served={served}
              past={past}
              onResume={resume}
              onQuizDay={setQuizDay}
              onStart={startSession}
              onQuiz={() => session && setQuizDay(session.dayNumber)}
            />
          ))}

        {screen === 'drill' &&
          (collection === null ? (
            pickFirst
          ) : done ? (
            <Notice
              title={resumed ? `Day ${resumed.dayNumber} is finished.` : "Today's words are done."}
              body={
                resumed
                  ? 'That sitting is complete. Back to the day you are on.'
                  : 'Come back tomorrow and the next set will be waiting.'
              }
              action={
                resumed ? (
                  <Button
                    onClick={closeResumed}
                    className="press bg-accent text-accent-fg glow-accent h-auto rounded-[18px] px-5 py-3 text-sm font-semibold"
                  >
                    Back to today
                  </Button>
                ) : undefined
              }
            />
          ) : card ? (
            <Drill
              key={card.word}
              card={card}
              collections={collections}
              mine={mine}
              position={position}
              total={drilling.length}
              finishing={resumed?.dayNumber}
              onLeave={resumed ? closeResumed : () => setScreen('today')}
              onCompose={() => setComposing(true)}
              onNext={advance}
              given={card ? given[card.id] : undefined}
              canGoBack={position > 0}
              onBack={() => setLooking(Math.max(0, position - 1))}
              onResume={looking !== null ? () => setLooking(null) : undefined}
              behind={looking !== null ? reached - position : 0}
            />
          ) : (
            <Notice
              title="Nothing due here."
              body="Pick a tier on Today to start a session, or add a word on You."
            />
          ))}

        {screen === 'you' && (
          <You day={startedAt ? dayOf(startedAt) : null} onQuiz={setQuizDay} />
        )}
      </div>

      {card && (
        <Compose
          card={card}
          open={composing}
          onOpenChange={setComposing}
          onDone={(text, grade) => {
            setMine({ text, grade })
            setComposing(false)
          }}
        />
      )}
    </AppShell>
  )
}
