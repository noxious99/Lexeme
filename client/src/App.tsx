import type * as React from 'react'
import { useMemo, useState } from 'react'

import { AppShell } from '@/components/lexeme/app-shell'
import { BottomNav, type Screen } from '@/components/lexeme/bottom-nav'
import { Button } from '@/components/ui/button'
import { useStore } from '@/lib/store'
import { DEFAULT_DAILY, type Tier, dailyIn, dayOf } from '@/lib/words'
import { Compose } from '@/screens/compose'
import { Drill, type Grade, type Written } from '@/screens/drill'
import { Home } from '@/screens/home'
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
  const { words, collections, roots, misses, loaded } = useStore()

  const [screen, setScreen] = useState<Screen>('home')

  /* the journey. startedAt is what makes "day 3" mean anything — it counts
     from the day this collection was picked up, not from a global epoch. */
  const [collection, setCollection] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState<Date | null>(null)
  const [daily, setDaily] = useState(DEFAULT_DAILY)

  /* the session */
  const [tier, setTier] = useState<Tier | null>(null)
  const [index, setIndex] = useState(0)
  const [mine, setMine] = useState<Written | null>(null)
  const [composing, setComposing] = useState(false)

  const queue = useMemo(
    () => (collection === null ? [] : dailyIn(words, collection, tier, daily)),
    [words, collection, tier, daily],
  )

  const card = queue.length ? queue[index % queue.length] : undefined
  const position = queue.length ? index % queue.length : 0

  function begin(id: number) {
    /* continuing an existing journey must not reset its day count */
    if (id !== collection) setStartedAt(new Date())
    setCollection(id)
    setTier(null)
    setIndex(0)
    setMine(null)
    setScreen('today')
  }

  function startSession(chosen: Tier | null) {
    setTier(chosen)
    setIndex(0)
    setMine(null)
    setScreen('drill')
  }

  function advance(_grade: Grade) {
    /* the grade is what the scheduler will eventually consume; for now
       it only decides that this word is done being looked at */
    setMine(null)
    setIndex((i) => i + 1)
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

  return (
    <AppShell nav={<BottomNav screen={screen} onNavigate={setScreen} />}>
      <div key={screen} className="fade">
        {screen === 'home' &&
          (collections.length === 0 ? (
            noData
          ) : (
            <Home
              words={words}
              collections={collections}
              active={collection}
              daily={daily}
              startedAt={startedAt}
              onDaily={setDaily}
              onStart={begin}
            />
          ))}

        {screen === 'today' &&
          (collections.length === 0 ? (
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
              daily={daily}
              startedAt={startedAt}
              onStart={startSession}
            />
          ))}

        {screen === 'drill' &&
          (collection === null ? (
            pickFirst
          ) : card ? (
            <Drill
              key={card.word}
              card={card}
              collections={collections}
              mine={mine}
              position={position}
              total={queue.length}
              onLeave={() => setScreen('today')}
              onCompose={() => setComposing(true)}
              onNext={advance}
            />
          ) : (
            <Notice
              title="Nothing due here."
              body="Pick a tier on Today to start a session, or add a word on You."
            />
          ))}

        {screen === 'you' && <You day={startedAt ? dayOf(startedAt) : null} />}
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
