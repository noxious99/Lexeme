import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MotionConfig } from 'motion/react'

import { Drawer } from '@/components/lexeme/drawer'
import { Nav, type Screen } from '@/components/lexeme/nav'
import { SkyCanvas } from '@/components/lexeme/sky-canvas'
import { type Step, byImportance, paceFor, planFor, studySet } from '@/lib/plan'
import type { Sky, View } from '@/lib/sky'
import { load, reload, useNow, useStore } from '@/lib/store'
import { useWide } from '@/lib/use-wide'
import { DEFAULT_DAILY, type Word } from '@/lib/words'
import { Auth } from '@/screens/auth'
import { Compose } from '@/screens/compose'
import { Entry } from '@/screens/entry'
import { Flow, FlowEnd, type FlowResult } from '@/screens/flow'
import { Listen } from '@/screens/listen'
import { Now } from '@/screens/now'
import { QuizScreen } from '@/screens/quiz'
import { Read } from '@/screens/read'
import { Setup } from '@/screens/setup'
import { SkyScreen } from '@/screens/sky-screen'
import { You } from '@/screens/you'

/* ============================================================
   One sky, with everything in front of it.

   The canvas never goes away. Each screen says where it wants the camera
   and the sky moves there, so going from one to another is a movement
   through one place rather than a change of page.
   ============================================================ */

/** What has taken over the whole screen, if anything has. */
type Doing =
  | { kind: 'flow'; steps: Step[]; key: number }
  | { kind: 'end'; result: FlowResult }
  | { kind: 'listen'; words: Word[] }
  | { kind: 'quiz'; day: number | null }

const MINUTES_KEY = 'lexe.me/minutes'
const storedMinutes = () => {
  try {
    const n = Number(localStorage.getItem(MINUTES_KEY))
    return n >= 2 && n <= 45 ? n : 10
  } catch {
    return 10
  }
}

export default function App() {
  const store = useStore()
  const { account, journey, sessions, collections } = store
  const now = useNow()
  const wide = useWide()

  const [screen, setScreen] = useState<Screen>('now')
  const [doing, setDoing] = useState<Doing | null>(null)
  const [star, setStar] = useState<string | null>(null)
  const [entry, setEntry] = useState<string | null>(null)
  /** the entry was opened for its AI tools, so it starts there */
  const [toPractice, setToPractice] = useState(false)
  const [writing, setWriting] = useState<string | null>(null)
  const [days, setDays] = useState(0)
  const [minutes, setMinutes] = useState(storedMinutes)
  const sky = useRef<Sky | null>(null)
  const onReady = useCallback((s: Sky | null) => void (sky.current = s), [])

  const own = collections.find((c) => c.own)?.id ?? null
  /* before a list is chosen, the sky shows what there is to choose */
  const list = journey?.collection ?? collections.find((c) => !c.own)?.id ?? ''
  const words = useMemo(() => studySet(store.words, list, own), [store.words, list, own])

  const live = sessions.find((s) => s.collection === list && Date.parse(s.endsAt) > now)
  const latest = sessions.find((s) => s.collection === list && s.reviewed > 0)
  const metToday = useMemo(() => {
    if (!live) return 0
    const since = Date.parse(live.startedAt)
    return words.filter((w) => w.memory.reps === 1 && Date.parse(w.memory.last!) >= since).length
  }, [words, live])
  const pace = useMemo(
    () => paceFor(words, journey?.daily ?? DEFAULT_DAILY, journey?.examOn ?? null, metToday, now),
    [words, journey, metToday, now],
  )

  const wandering = Boolean(account && journey) && screen === 'sky' && !doing

  const view = useMemo((): View => {
    if (doing?.kind === 'flow' || doing?.kind === 'listen')
      return star
        ? { kind: 'star', id: star, x: 0.5, y: doing.kind === 'listen' ? 0.17 : innerHeight <= 700 ? 0.125 : 0.2, zoom: 2.1 }
        : { kind: 'whole', x: 0.5, y: 0.3, size: 2 }
    if (doing?.kind === 'end') return { kind: 'whole', x: 0.5, y: 0.17, size: wide ? 0.9 : 1.05 }
    if (wandering) return { kind: 'free' }
    /* behind reading, only the outskirts: no moon under the text */
    if (account && journey && (screen === 'read' || screen === 'you'))
      return { kind: 'whole', x: 0.5, y: -0.25, size: 1.9 }
    if (wide) return { kind: 'whole', x: 0.68, y: 0.5, size: 0.98 }
    return { kind: 'whole', x: 0.5, y: 0.17, size: 1.12 }
  }, [doing, star, wandering, wide, screen, account, journey])

  function changeMinutes(m: number) {
    setMinutes(m)
    try {
      localStorage.setItem(MINUTES_KEY, String(m))
    } catch {
      /* it just starts from ten next time */
    }
  }

  const begin = (mins: number) => {
    const { steps } = planFor(words, mins, Date.now())
    if (!steps.length) return
    setEntry(null)
    setDays(0)
    setStar(steps[0].id)
    setDoing({ kind: 'flow', steps, key: Date.now() })
  }

  const listen = () => {
    const met = words
      .filter((w) => w.memory.reps > 0)
      .sort((a, b) => Date.parse(a.memory.due!) - Date.parse(b.memory.due!))
    /* with nothing met yet, hear the first words that are coming */
    const heard = met.length ? met : byImportance(words)
    setStar(heard[0]?.id ?? null)
    if (heard.length) setDoing({ kind: 'listen', words: heard.slice(0, 60) })
  }

  const go = (to: Screen) => {
    setScreen(to)
    setEntry(null)
    setDays(0)
    window.scrollTo(0, 0)
  }

  const stop = useCallback(() => {
    setDoing(null)
    setStar(null)
  }, [])
  const flare = useCallback((id: string, good: boolean) => sky.current?.flare(id, good), [])
  const finish = useCallback((result: FlowResult) => setDoing({ kind: 'end', result }), [])
  const show = useCallback((id: string) => {
    setToPractice(false)
    setEntry(id)
  }, [])
  const practise = useCallback((id: string) => {
    setToPractice(true)
    setEntry(id)
  }, [])
  const pick = useCallback((id: string | null) => {
    setToPractice(false)
    setEntry(id)
    if (id) sky.current?.visit(id, matchMedia('(min-width: 900px)').matches ? 0 : 0.28)
  }, [])

  const open = words.find((w) => w.id === entry)
  /* kept while the panel slides away, so it does not empty on the way */
  const [lastOpen, setLastOpen] = useState<Word | undefined>()
  if (open && open !== lastOpen) setLastOpen(open)
  const shown = open ?? lastOpen

  /* signed out part way through: nothing carries on behind the sign-in */
  if (store.loaded && !account && doing) {
    setDoing(null)
    setStar(null)
    setEntry(null)
    setWriting(null)
  }

  let front: React.ReactNode
  if (!store.loaded) front = <Waiting unreachable={store.unreachable} />
  else if (!account) front = <Auth />
  else if (!journey) front = <Setup collections={collections} onReady={() => go('now')} />
  else if (doing?.kind === 'flow')
    front = (
      <Flow
        key={doing.key}
        steps={doing.steps}
        words={words}
        covered={entry !== null || writing !== null}
        onLook={setStar}
        onFlare={flare}
        onOpen={practise}
        onLeave={stop}
        onDone={finish}
      />
    )
  else if (doing?.kind === 'end')
    front = (
      <FlowEnd
        result={doing.result}
        words={words}
        onMore={planFor(words, 5, now).steps.length ? () => begin(5) : null}
        onWrite={setWriting}
        onOpen={show}
        onQuiz={latest ? () => setDoing({ kind: 'quiz', day: null }) : null}
        onClose={() => {
          stop()
          go('now')
        }}
      />
    )
  else if (doing?.kind === 'listen')
    front = <Listen words={doing.words} onLook={setStar} onLeave={stop} />
  else if (doing?.kind === 'quiz') front = (
      <QuizScreen
        day={doing.day}
        onLeave={() => {
          stop()
          /* answers got wrong have moved words on the server */
          void reload()
        }}
      />
    )
  else
    front = (
      <>
        <main>
          {screen === 'now' && (
            <Now
              words={words}
              now={now}
              pace={pace}
              minutes={minutes}
              onMinutes={changeMinutes}
              onBegin={() => begin(minutes)}
              onListen={listen}
              onQuiz={latest ? () => setDoing({ kind: 'quiz', day: null }) : null}
              onOpen={show}
              onSetDate={() => go('you')}
            />
          )}
          {screen === 'sky' && (
            <SkyScreen
              words={words}
              now={now}
              days={days}
              onDays={setDays}
              examIn={pace.daysLeft}
              onFind={pick}
              onZoom={(f) => sky.current?.zoomBy(f)}
            />
          )}
          {screen === 'read' && <Read words={words} now={now} onOpen={show} />}
          {screen === 'you' && (
            <You
              account={account}
              journey={journey}
              words={words}
              collections={collections}
              sessions={sessions}
              pace={pace}
              unsaved={store.unsaved}
              onQuiz={(day) => setDoing({ kind: 'quiz', day })}
            />
          )}
        </main>
        <Nav screen={screen} onGo={go} />
      </>
    )

  /* behind a page of text the sky steps back */
  const dim = doing?.kind === 'quiz' || (!doing && account && journey && (screen === 'read' || screen === 'you'))

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-canvas fixed inset-0" />
      <div className="transition-opacity duration-500" style={{ opacity: dim ? 0.16 : 1 }}>
        <SkyCanvas
          words={words}
          view={view}
          days={wandering ? days : 0}
          open={wandering}
          selected={wandering ? entry : doing?.kind === 'flow' || doing?.kind === 'listen' ? star : null}
          preview={store.loaded && !account}
          onPick={pick}
          onReady={onReady}
        />
      </div>

      {front}

      <Drawer
        open={open !== undefined}
        onClose={() => setEntry(null)}
        title={shown?.word ?? ''}
        modal={!wandering}
      >
        {shown && (
          <Entry
            key={shown.id}
            word={shown}
            words={words}
            now={now}
            toPractice={toPractice}
            onOpen={wandering ? pick : show}
            onWrite={setWriting}
            onGone={() => setEntry(null)}
          />
        )}
      </Drawer>
      <Compose word={words.find((w) => w.id === writing) ?? null} onClose={() => setWriting(null)} />
    </MotionConfig>
  )
}

/** Before the first answer from the server, which may still be waking up. */
function Waiting({ unreachable }: { unreachable: boolean }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(t)
  }, [])
  return (
    <main className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      <p className="font-word text-2xl">lexe.me</p>
      {unreachable ? (
        <>
          <p className="text-ink-2 mt-3 max-w-[34ch]">
            The server could not be reached. Check your connection and try again.
          </p>
          <button type="button" onClick={() => void load()} className="btn btn-moon mt-5">
            Try again
          </button>
        </>
      ) : (
        <p role="status" className="text-ink-2 mt-3 flex min-h-[3em] max-w-[34ch] items-start gap-2">
          {slow && 'Waking the server. The first visit in a while can take up to a minute.'}
        </p>
      )}
    </main>
  )
}
