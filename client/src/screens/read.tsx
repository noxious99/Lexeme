import { useEffect, useMemo, useState } from 'react'

import { recallAt } from '@/lib/memory'
import { readThrough, sentenceAround } from '@/lib/reading'
import { type Draft, addWord, lookUp } from '@/lib/store'
import { type Word, plural } from '@/lib/words'
import { cn } from '@/lib/utils'

const SAMPLE = `The committee's first report was a model of equivocation. Its authors, reticent about the scale of the failure, buried their most salient findings beneath a plethora of platitudes, and what criticism survived was tepid.

The second was written by a maverick from the statistics office. Terse, lucid and occasionally caustic, it refuted the earlier account line by line. Nobody could assuage the minister afterwards. She had spent a year burnishing a reputation for probity, and here was meticulous evidence that her department had been, at best, credulous.`

/* Paste anything. The words you are learning light up where they stand,
   and any word you did not know is added with the sentence you met it in. */
export function Read({
  words,
  now,
  onOpen,
}: {
  words: Word[]
  now: number
  onOpen: (id: string) => void
}) {
  const [draft, setDraft] = useState('')
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const tokens = useMemo(() => readThrough(text, words), [text, words])
  const found = new Set(tokens.flatMap((t) => t.word?.id ?? []))

  if (!text) {
    return (
      <Page>
        <h1 className="font-word text-3xl font-medium tracking-[-0.015em]">Read something real.</h1>
        <p className="text-ink-2 mt-3">
          Paste an article, an essay or a page of a book. The words you are learning light up where
          they stand, and you can add any word you did not know.
        </p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Text to read"
          placeholder="Paste it here"
          rows={9}
          className="field font-word mt-6 resize-y p-5 text-lg"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => setText(draft.trim())}
            className="btn btn-moon flex-1 text-base"
          >
            Light it up
          </button>
          <button type="button" onClick={() => setText(SAMPLE)} className="btn btn-line flex-1">
            Try a sample
          </button>
        </div>
        <AddByHand />
      </Page>
    )
  }

  return (
    <Page>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-semibold">
          {found.size === 0
            ? 'None of your words are in this one.'
            : `${plural(found.size, 'word')} from your sky.`}
        </h1>
        <button
          type="button"
          onClick={() => {
            setText('')
            setPicked(null)
          }}
          className="btn btn-line min-h-[44px]"
        >
          Read something else
        </button>
      </div>
      <p className="text-ink-2 mt-2">Tap a lit word to read its entry, or any other to add it.</p>

      <div className={cn('font-word mt-6 text-[1.3125rem] leading-[1.65] whitespace-pre-wrap', picked !== null && 'pb-56')}>
        {tokens.map((t, i) => {
          if (!t.isWord) return <span key={i}>{t.text}</span>
          const recall = t.word ? recallAt(t.word.memory, now) : null
          return (
            /* a span, because a button cannot flow with the text around it
               and leaves full stops stranded on the next line */
            <span
              key={i}
              role="button"
              tabIndex={t.word ? 0 : -1}
              onClick={() => (t.word ? onOpen(t.word.id) : setPicked(i))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                if (t.word) onOpen(t.word.id)
                else setPicked(i)
              }}
              className={cn(
                'cursor-pointer rounded-sm',
                t.word && 'underline decoration-2 underline-offset-[0.22em]',
                t.word && recall === null && 'decoration-control decoration-dotted',
                recall !== null && recall >= 0.9 && 'text-moon decoration-moon/50',
                recall !== null && recall < 0.9 && 'text-ember decoration-ember/50',
                !t.word && 'hover:bg-raised',
                picked === i && 'bg-raised',
              )}
            >
              {t.text}
            </span>
          )
        })}
      </div>

      {picked !== null && (
        <Catch
          key={picked}
          term={tokens[picked].text}
          sentence={sentenceAround(tokens, picked)}
          onClose={() => setPicked(null)}
        />
      )}
    </Page>
  )
}

const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="relative z-10 mx-auto w-full max-w-[620px] px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-32 wide:pt-16">
    {children}
  </div>
)

/** What the dictionary says about a word while it is being considered. */
function useLookUp(term: string, wait: number) {
  const [result, setResult] = useState<{ term: string; data: Draft | null } | null>(null)
  const clean = term.trim().toLowerCase()
  useEffect(() => {
    if (clean.length < 2) return
    const stop = new AbortController()
    const t = setTimeout(() => {
      void lookUp(clean, stop.signal).then((data) => {
        if (!stop.signal.aborted) setResult({ term: clean, data })
      })
    }, wait)
    return () => {
      clearTimeout(t)
      stop.abort()
    }
  }, [clean, wait])
  const settled = result?.term === clean
  return { clean, found: settled ? result.data : null, looking: clean.length >= 2 && !settled }
}

/** The bar that comes up for a word tapped in a passage. */
function Catch({
  term,
  sentence,
  onClose,
}: {
  term: string
  sentence: string
  onClose: () => void
}) {
  const { clean, found, looking } = useLookUp(term, 0)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function add() {
    setBusy(true)
    const res = await addWord({ ...found, word: clean, example: sentence || found?.example })
    setBusy(false)
    if (res.ok) onClose()
    else setNote(res.reason)
  }

  return (
    <div className="bg-surface fixed inset-x-3 bottom-24 z-30 mx-auto max-w-[560px] rounded-[28px] p-5 wide:bottom-6">
      <p className="font-word text-xl">{clean}</p>
      <p className="text-ink-2 mt-1 min-h-[1.5em]" aria-live="polite">
        {looking ? (
          <span className="flex items-center gap-2">
            <span className="waiting" /> Looking it up
          </span>
        ) : found?.gloss ? (
          found.gloss
        ) : (
          'No dictionary entry found. You can still add it with this sentence.'
        )}
      </p>
      {note && <p className="text-ember mt-2">{note}</p>}
      <div className="mt-4 flex gap-2">
        <button type="button" disabled={busy || looking} onClick={() => void add()} className="btn btn-moon flex-1">
          Add with this sentence
        </button>
        <button type="button" onClick={onClose} className="btn btn-quiet">
          Leave it
        </button>
      </div>
    </div>
  )
}

/** For a word met on paper, with nothing to paste. */
function AddByHand() {
  const [term, setTerm] = useState('')
  const [gloss, setGloss] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const { clean, found, looking } = useLookUp(term, 400)
  const meaning = gloss.trim() || found?.gloss || ''

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await addWord({ ...found, word: clean, gloss: meaning })
    setBusy(false)
    if (res.ok) {
      setNote({ ok: true, text: `${res.word.word} is in your sky.` })
      setTerm('')
      setGloss('')
    } else setNote({ ok: false, text: res.reason })
  }

  return (
    <form onSubmit={submit} className="mt-10 border-t pt-6">
      <h2 className="text-base font-semibold">Or add one word</h2>
      <div className="mt-3 flex flex-col gap-2">
        <input
          value={term}
          onChange={(e) => {
            setTerm(e.target.value)
            setNote(null)
          }}
          aria-label="The word"
          placeholder="The word"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          className="field"
        />
        <input
          value={gloss}
          onChange={(e) => setGloss(e.target.value)}
          aria-label="What it means"
          placeholder={found?.gloss ?? (looking ? 'Looking it up' : 'What it means')}
          className="field"
        />
        <button type="submit" disabled={!clean || !meaning || busy} className="btn btn-line">
          Add to your sky
        </button>
      </div>
      <p role="status" className={cn('mt-2', note?.ok ? 'text-moon' : 'text-ember')}>
        {note?.text}
      </p>
    </form>
  )
}
