import { useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipForward, X } from 'lucide-react'

import { Lit } from '@/components/lexeme/word-parts'
import { hush, pronounce, speak } from '@/lib/speech'
import { type Word, sensesOf } from '@/lib/words'

/* For when your hands or eyes are busy. Each word is said, then there is a
   gap to answer in your head, then the meaning and a sentence. Nothing is
   graded: hearing a word is not the same as recalling it, and the sky
   should not be told otherwise. */

const THINK_MS = 3200
const BREATH_MS = 1100

const wait = (ms: number, stop: AbortSignal) =>
  new Promise<void>((done) => {
    const t = setTimeout(done, ms)
    stop.addEventListener('abort', () => {
      clearTimeout(t)
      done()
    })
  })

export function Listen({
  words,
  onLook,
  onLeave,
}: {
  words: Word[]
  onLook: (id: string) => void
  onLeave: () => void
}) {
  const [at, setAt] = useState(0)
  const [on, setOn] = useState(true)
  const [told, setTold] = useState(false)
  const leave = useRef(onLeave)
  useEffect(() => {
    leave.current = onLeave
  })
  const word = words[at % words.length]

  useEffect(() => {
    if (!on) return
    const stop = new AbortController()
    const { signal } = stop
    onLook(word.id)
    void (async () => {
      setTold(false)
      await wait(350, signal)
      if (!signal.aborted) await pronounce(word)
      if (!signal.aborted) await wait(THINK_MS, signal)
      if (signal.aborted) return
      setTold(true)
      await speak(sensesOf(word)[0] ?? '')
      if (!signal.aborted) await wait(BREATH_MS / 2, signal)
      if (!signal.aborted && word.example) await speak(word.example)
      if (!signal.aborted) await wait(BREATH_MS, signal)
      if (!signal.aborted) setAt((i) => i + 1)
    })()
    return () => {
      stop.abort()
      hush()
    }
  }, [on, word, onLook])

  /* a phone that goes to sleep stops talking */
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let gone = false
    void navigator.wakeLock
      ?.request('screen')
      .then((l) => (gone ? void l.release() : void (lock = l)))
      .catch(() => {})
    return () => {
      gone = true
      void lock?.release()
    }
  }, [])

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave.current()
      if (e.target instanceof HTMLButtonElement) return
      if (e.key === ' ') {
        e.preventDefault()
        setOn((o) => !o)
      }
      if (e.key === 'ArrowRight') setAt((i) => i + 1)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [])

  return (
    <div className="fixed inset-0 z-20 flex flex-col px-6 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <button type="button" onClick={onLeave} aria-label="Stop listening" className="btn btn-icon -ml-3">
        <X className="size-5" />
      </button>
      <div className="mx-auto mt-[24dvh] w-full max-w-[540px] flex-1 text-center">
        <h1 className="font-word text-[clamp(2.25rem,11vw,3.5rem)] leading-none font-medium">
          {word.word}
        </h1>
        <div className="mt-6 min-h-[9rem]">
          {told && (
            <>
              <p className="font-word text-xl">{sensesOf(word)[0]}</p>
              <p className="font-word text-ink-2 mt-3 text-lg">
                <Lit sentence={word.example} word={word.word} />
              </p>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => setOn(!on)}
          aria-label={on ? 'Pause' : 'Carry on'}
          className="btn btn-moon size-[72px] p-0"
        >
          {on ? <Pause className="size-7" /> : <Play className="size-7 translate-x-0.5" />}
        </button>
        <button type="button" onClick={() => setAt(at + 1)} aria-label="Next word" className="btn btn-line size-14 p-0">
          <SkipForward className="size-5" />
        </button>
      </div>
      <p className="text-ink-3 mt-5 text-center">Listening does not change when a word comes back.</p>
    </div>
  )
}
