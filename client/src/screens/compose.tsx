import { useState } from 'react'

import { Drawer } from '@/components/lexeme/drawer'
import { api } from '@/lib/api'
import { saveSentence } from '@/lib/store'
import { type Grade, type Word, findIn, plural, posOf, sensesOf, withArticle } from '@/lib/words'
import { cn } from '@/lib/utils'

/* ============================================================
   Write a sentence, and have it read.

   The checks are named after the three ways a freshly learned word goes
   wrong:

     sense  a meaning the entry does not list
     fit    the sentence asserts the word instead of earning it. "The
            review was desultory" is grammatical and proves nothing.
     idiom  collocation, preposition, register

   There is no score. What is written is kept, and becomes the cue the next
   time the word comes up.
   ============================================================ */

type CheckId = 'sense' | 'fit' | 'idiom'
type Check = { id: CheckId; verdict: 'holds' | 'work'; note: string }
type Result = { checks: Check[]; stronger: string; grade: Grade; offline?: boolean }

const CHECKS: { id: CheckId; asks: string }[] = [
  { id: 'sense', asks: 'Right meaning' },
  { id: 'fit', asks: 'Context earns it' },
  { id: 'idiom', asks: 'Reads naturally' },
]

const MIN_WORDS = 5

/* When the reader cannot be reached. It can only see one thing, which is
   whether the word was given anything to do, so that is all it claims. */
function thinCheck(text: string): Result {
  const bare = /\b(is|was|were|are)\s+(very\s+|quite\s+|so\s+)?\w+[.!?]?$/i.test(text)
  const weak = text.split(/\s+/).length < 8 || bare
  return {
    checks: [
      {
        id: 'fit',
        verdict: weak ? 'work' : 'holds',
        note: weak
          ? 'It states the word and stops. Say who, where or why.'
          : 'There is enough around the word to show what is going on.',
      },
    ],
    stronger: '',
    grade: weak ? 'hard' : 'good',
    offline: true,
  }
}

export function Compose({ word, onClose }: { word: Word | null; onClose: () => void }) {
  /* held on to so the panel still has something in it while it leaves */
  const [shown, setShown] = useState(word)
  if (word && word !== shown) setShown(word)
  return (
    <Drawer open={word !== null} onClose={onClose} title={`Write with ${shown?.word ?? ''}`}>
      {shown && <Writer key={shown.id} word={shown} onDone={onClose} />}
    </Drawer>
  )
}

function Writer({ word, onDone }: { word: Word; onDone: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Result | null>(null)
  const [failed, setFailed] = useState(false)

  const clean = text.trim()
  const count = clean ? clean.split(/\s+/).length : 0
  const uses = findIn(clean, word.word) !== null
  const missing = !uses
    ? `Use ${word.word}, in any form.`
    : count < MIN_WORDS
      ? `${plural(MIN_WORDS - count, 'more word')} at least.`
      : null

  async function check() {
    setBusy(true)
    try {
      const r = await api('/api/compose/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: word.word,
          pos: posOf(word),
          senses: sensesOf(word),
          sentence: clean,
        }),
      })
      if (!r.ok) throw new Error(String(r.status))
      setRes((await r.json()) as Result)
    } catch {
      setRes(thinCheck(clean))
    }
    setBusy(false)
  }

  async function keep() {
    if (!res) return
    setBusy(true)
    const ok = await saveSentence(word, clean, res.grade)
    setBusy(false)
    if (ok) onDone()
    else setFailed(true)
  }

  return (
    <div>
      <h2 className="font-word pr-12 text-2xl font-medium">{word.word}</h2>
      <p className="font-word text-ink-2 mt-2 text-lg">
        {word.pos && `${withArticle(posOf(word))}. `.replace(/^./, (c) => c.toUpperCase())}
        {sensesOf(word)[0]}
      </p>

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setRes(null)
          setFailed(false)
        }}
        maxLength={400}
        rows={4}
        aria-label={`A sentence using ${word.word}`}
        placeholder="One sentence that could only be about this word"
        className="field font-word mt-5 resize-none p-4 text-lg"
      />

      {!res ? (
        <>
          <button
            type="button"
            onClick={() => void check()}
            disabled={missing !== null || busy}
            className="btn btn-moon mt-3 w-full text-base"
          >
            {busy ? (
              <>
                <span className="waiting" /> Reading it
              </>
            ) : (
              'Check it'
            )}
          </button>
          <p className="text-ink-3 mt-3">
            {missing ?? 'Checked by AI for meaning, context and phrasing.'}
          </p>
        </>
      ) : (
        <div aria-live="polite" className="mt-5">
          <ul className="flex flex-col gap-4">
            {CHECKS.map(({ id, asks }) => {
              const c = res.checks.find((x) => x.id === id)
              if (!c) return null
              const holds = c.verdict === 'holds'
              return (
                <li key={id}>
                  <p className={cn('font-semibold', holds ? 'text-moon' : 'text-ember')}>
                    {res.offline ? 'Gives it a situation' : asks}: {holds ? 'yes' : 'not yet'}
                  </p>
                  <p className="text-ink-2 mt-0.5">{c.note}</p>
                </li>
              )
            })}
          </ul>
          {res.stronger && (
            <div className="mt-5 border-t pt-4">
              <p className="font-semibold">The same idea, stronger</p>
              <p className="font-word text-ink-2 mt-1 text-lg">{res.stronger}</p>
            </div>
          )}
          {res.offline && (
            <p className="text-ink-3 mt-4">
              The full check could not be reached. Compare your sentence with the meaning above:
              nothing has checked that you used the word correctly.
            </p>
          )}
          {failed && <p className="text-ember mt-4">It was not saved. Try again.</p>}
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => void keep()}
              disabled={busy}
              className="btn btn-moon flex-1 text-base"
            >
              Keep it as my card
            </button>
            <button type="button" onClick={() => setRes(null)} className="btn btn-line">
              Rewrite
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
