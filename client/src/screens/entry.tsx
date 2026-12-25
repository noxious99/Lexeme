import type * as React from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

import { Lit, RootSplit, Say, Sound } from '@/components/lexeme/word-parts'
import { CONSTELLATIONS, constellationOf } from '@/lib/constellations'
import { recallAt } from '@/lib/memory'
import { isOwn, ask, removeWord, saveNote } from '@/lib/store'
import { TIER_NOTE, type Word, inWords, plural, posOf, sensesOf } from '@/lib/words'
import { cn } from '@/lib/utils'

const DAY_MS = 86_400_000

/* Everything there is to know about one word. Reading order is order of
   use: what it means, how it is used, how it came to mean that, and then
   the words around it. */
export function Entry({
  word,
  words,
  now,
  toPractice,
  onOpen,
  onWrite,
  onGone,
}: {
  word: Word
  words: Word[]
  now: number
  /** open at the AI tools rather than at the top */
  toPractice: boolean
  onOpen: (id: string) => void
  onWrite: (id: string) => void
  /** it was one of the learner's own and has been removed */
  onGone: () => void
}) {
  const home = constellationOf(word.word)
  const across = home?.opposite != null ? CONSTELLATIONS[home.opposite] : null
  const byName = new Map(words.map((w) => [w.word, w]))
  const members = (names: string[]) => names.flatMap((n) => byName.get(n) ?? [])

  const practice = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const at = practice.current
    const pane = at?.closest('.scroll')
    if (!toPractice || !at || !pane) return
    pane.scrollTop += at.getBoundingClientRect().top - pane.getBoundingClientRect().top
  }, [toPractice])

  return (
    <article>
      <div className="flex items-start gap-1 pr-12">
        <h2 className="font-word text-3xl font-medium tracking-[-0.015em] break-words">
          {word.word}
        </h2>
        <Say word={word} />
      </div>
      <Sound word={word} className="mt-2" />

      <div className="font-word mt-5 flex flex-col gap-2 text-xl">
        {sensesOf(word).map((s) => (
          <p key={s}>{s}</p>
        ))}
        {sensesOf(word).length === 0 && <p className="text-ink-2">No definition saved.</p>}
      </div>

      <Standing word={word} now={now} />

      {word.example && (
        <p className="font-word text-ink-2 mt-5 text-lg">
          <Lit sentence={word.example} word={word.word} />
        </p>
      )}

      {word.hasEtymology && (
        <Part title="Where it comes from">
          {word.morphs.length > 0 && <RootSplit morphs={word.morphs} />}
          <p className={cn('text-ink-2', word.morphs.length > 0 && 'mt-4')}>{word.origin}</p>
          {word.family.length > 0 && (
            <p className="text-ink-2 mt-3">
              Same root:{' '}
              {word.family.map((f, i) => {
                const known = byName.get(f)
                return (
                  <span key={f}>
                    {i > 0 && ', '}
                    {known ? (
                      <button type="button" onClick={() => onOpen(known.id)} className="link font-word text-base">
                        {f}
                      </button>
                    ) : (
                      <span className="font-word text-ink text-base">{f}</span>
                    )}
                  </span>
                )
              })}
            </p>
          )}
        </Part>
      )}

      {home && (
        <Part title={home.name}>
          <Neighbours words={members(home.words).filter((w) => w.id !== word.id)} now={now} onOpen={onOpen} />
          {across && (
            <>
              <h3 className="mt-5 text-base font-semibold">Facing it: {across.name.toLowerCase()}</h3>
              <Neighbours words={members(across.words)} now={now} onOpen={onOpen} />
            </>
          )}
          <p className="text-ink-3 mt-3 text-xs">
            Words in one constellation are close in meaning, not interchangeable.
          </p>
        </Part>
      )}

      <div ref={practice}>
        <Part title={`Practice ${word.word} with AI`}>
          {word.mine ? (
            <p className="font-word text-lg">
              <Lit sentence={word.mine} word={word.word} />
            </p>
          ) : (
            <p className="text-ink-2">
              Write a sentence with it. AI tells you what works and what does not, and the one you
              keep becomes its card.
            </p>
          )}
          <button type="button" onClick={() => onWrite(word.id)} className="btn btn-line mt-3 w-full">
            {word.mine ? 'Write another sentence' : 'Write a sentence'}
          </button>
          <Ask key={word.id} word={word} near={home ? members(home.words) : []} />
        </Part>
      </div>

      <Part title="What makes it stick for you">
        <Hook key={word.id} word={word} />
      </Part>

      {isOwn(word) && <Remove word={word} onGone={onGone} />}
    </article>
  )
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 border-t pt-5">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      {children}
    </section>
  )
}

/** Where the word stands in memory, said plainly. */
function Standing({ word, now }: { word: Word; now: number }) {
  const m = word.memory
  const recall = recallAt(m, now)
  if (recall === null || !m.due) {
    return <p className="text-ink-3 mt-4">Not met yet. {word.tier || isOwn(word) ? `${TIER_NOTE[word.tier]}.` : ''}</p>
  }
  const due = (Date.parse(m.due) - now) / DAY_MS
  return (
    <p className="text-ink-2 mt-4">
      <span className={cn('font-semibold', recall >= 0.9 ? 'text-moon' : 'text-ember')}>
        {Math.round(recall * 100)}% likely to be remembered now.
      </span>{' '}
      {due <= 0 ? 'Due for another look.' : `Back ${inWords(due)}.`} Seen {plural(m.reps, 'time')}
      {m.lapses > 0 && `, lost ${plural(m.lapses, 'time')}`}.
    </p>
  )
}

function Neighbours({
  words,
  now,
  onOpen,
}: {
  words: Word[]
  now: number
  onOpen: (id: string) => void
}) {
  return (
    <ul className="font-word flex flex-wrap gap-x-4 text-lg">
      {words.map((w) => {
        const r = recallAt(w.memory, now)
        return (
          <li key={w.id}>
            <button
              type="button"
              title={sensesOf(w)[0]}
              onClick={() => onOpen(w.id)}
              className={cn(
                'py-1 hover:underline',
                r === null ? 'text-ink-2' : r >= 0.9 ? 'text-moon' : 'text-ember',
              )}
            >
              {w.word}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** The learner's own way of remembering it. Saved when they leave it. */
function Hook({ word }: { word: Word }) {
  const [text, setText] = useState(word.note)
  const [state, setState] = useState<'idle' | 'saved' | 'failed'>('idle')

  async function save() {
    const clean = text.trim()
    if (clean === word.note) return
    setState((await saveNote(word, clean)) ? 'saved' : 'failed')
  }

  return (
    <div>
      <textarea
        aria-label="What makes it stick for you"
        rows={2}
        maxLength={400}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setState('idle')
        }}
        onBlur={() => void save()}
        placeholder="A rhyme, a person, a picture"
        className="field resize-none"
      />
      <p role="status" className={cn('mt-1 text-xs', state === 'failed' ? 'text-ember' : 'text-ink-3')}>
        {state === 'saved' && 'Saved. You will see it on the back of the card.'}
        {state === 'failed' && 'Not saved. Check your connection, then tap out of the box again.'}
      </p>
    </div>
  )
}

function Ask({ word, near }: { word: Word; near: Word[] }) {
  const [text, setText] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [reply, setReply] = useState<{ answer: string } | { error: string } | null>(null)
  const twin = near.find((w) => w.id !== word.id && w.pos === word.pos)
  const ideas = [
    ...(twin ? [`How is it different from ${twin.word}?`] : []),
    'Give me a way to remember it',
    'Use it in an academic sentence',
  ]

  /* one at a time, so an answer always sits under its own question */
  const waiting = asked !== null && reply === null

  async function put(question: string) {
    const clean = question.trim()
    if (!clean || waiting) return
    setAsked(clean)
    setReply(null)
    setText('')
    setReply(await ask({ word: word.word, pos: posOf(word), senses: sensesOf(word) }, clean))
  }

  return (
    <div className="mt-6">
      <h4 className="mb-3 font-semibold">Or ask about it</h4>
      {asked && (
        <div className="mb-4" aria-live="polite">
          <p className="font-semibold">{asked}</p>
          {reply === null ? (
            <p className="text-ink-2 mt-1 flex items-center gap-2">
              <span className="waiting" /> Thinking
            </p>
          ) : 'answer' in reply ? (
            <>
              <p className="text-ink-2 mt-1 whitespace-pre-line">{reply.answer}</p>
              <p className="text-ink-3 mt-1 text-xs">Written by AI. It can be wrong.</p>
            </>
          ) : (
            <p className="text-ember mt-1">{reply.error}</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {ideas
          .filter((i) => i !== asked)
          .map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => void put(i)}
              disabled={waiting}
              className="btn btn-line min-h-[44px] px-4 text-sm font-medium"
            >
              {i}
            </button>
          ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void put(text)
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          aria-label={`Your question about ${word.word}`}
          placeholder="Or ask your own"
          className="field"
        />
        <button type="submit" disabled={!text.trim() || waiting} className="btn btn-line">
          Ask
        </button>
      </form>
    </div>
  )
}

function Remove({ word, onGone }: { word: Word; onGone: () => void }) {
  const [sure, setSure] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <div className="mt-6 border-t pt-5">
      {sure ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-ink-2 w-full">This also deletes what you have learned of it.</p>
          <button
            type="button"
            className="btn btn-line"
            onClick={() =>
              void removeWord(word).then((ok) => (ok ? onGone() : setFailed(true)))
            }
          >
            Remove {word.word}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setSure(false)}>
            Keep it
          </button>
          {failed && <p className="text-ember w-full">It could not be removed. Try again.</p>}
        </div>
      ) : (
        <button type="button" className="link" onClick={() => setSure(true)}>
          Remove from your words
        </button>
      )}
    </div>
  )
}
