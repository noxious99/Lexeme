import type * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { Check, Plus, Search, Trash2, X } from 'lucide-react'

import { Eyebrow } from '@/components/lexeme/eyebrow'
import { HueChip, HueDot } from '@/components/lexeme/hue-chip'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  LEVELS,
  TIERS,
  type Word,
  type Collection,
  collectionOf,
  hueOf,
  progressOf,
} from '@/lib/words'
import {
  MY_READING,
  type Draft,
  addWord,
  isAdded,
  lookUp,
  removeWord,
  useCollections,
  useWords,
} from '@/lib/store'
import { hueClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* ============================================================
   YOU

   Your standing and your library in one screen, because on a phone they
   are the same errand: what have I got, and let me put another one in.
   Splitting them would have cost a fifth tab, and four is already the
   most a thumb wants.

   Three parts, in the order you need them: where you are, adding a word,
   and everything you have.
   ============================================================ */

function Standing({
  words,
  collections,
  day,
}: {
  words: Word[]
  collections: Collection[]
  day: number | null
}) {
  const p = progressOf(words, 0)
  const mine = words.filter((w) => w.collection === MY_READING).length

  return (
    <Card className="ring-hairline gap-0 rounded-[26px] p-[18px]">
      <div className="flex items-baseline justify-between gap-3">
        <Eyebrow>Where you are</Eyebrow>
        {day !== null && <span className="font-data text-fg-muted text-[10px]">DAY {day}</span>}
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-fg lit-woad text-[40px] leading-none">{p.pct}%</span>
        <span className="text-fg-muted text-[12.5px]">
          of {p.total.toLocaleString()} words carried
        </span>
      </div>
      <Progress value={p.pct} className="bg-sunken mt-3 h-1.5 [&>*]:bg-woad" />

      {/* the same four steps the wall uses, so the vocabulary is shared */}
      <div className="border-hairline mt-4 grid grid-cols-4 gap-2 border-t pt-4">
        {LEVELS.map((level, i) => (
          <div key={level.name}>
            <div
              className={cn(
                'font-display text-[22px] leading-none',
                i === 0 ? 'text-fg-faint' : 'text-woad',
              )}
              style={{ fontWeight: level.weight }}
            >
              {words.filter((w) => w.mastery === i).length}
            </div>
            <div className="font-data text-fg-muted mt-1.5 text-[9px] tracking-[0.1em] uppercase">
              {level.name}
            </div>
          </div>
        ))}
      </div>

      <div className="border-hairline mt-4 flex flex-wrap gap-1.5 border-t pt-4">
        {collections.map((c) => (
          <HueChip key={c.id} hue={c.hue}>
            <HueDot className="size-1.5" /> {c.name}{' '}
            {words.filter((w) => w.collection === c.id).length}
          </HueChip>
        ))}
        {mine === 0 && (
          <span className="text-fg-faint self-center text-[11px]">— nothing added yet</span>
        )}
      </div>
    </Card>
  )
}

function AddWord() {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [gloss, setGloss] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  /* The result is stored with the term it belongs to, so a stale answer
     is discarded during render rather than cleared by the effect. */
  const [result, setResult] = useState<{ term: string; data: Draft | null } | null>(null)
  const abort = useRef<AbortController | null>(null)

  const clean = term.trim().toLowerCase()
  const found = result?.term === clean ? result.data : null

  /* Look the word up while they are still typing the definition, so the
     dictionary usually beats them to it. If it never answers, the typed
     definition is what gets saved — the add is never blocked on network. */
  useEffect(() => {
    if (clean.length < 3) return
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    const t = setTimeout(async () => {
      setBusy(true)
      const got = await lookUp(clean, ac.signal)
      if (!ac.signal.aborted) {
        setResult({ term: clean, data: got })
        setBusy(false)
      }
    }, 450)
    return () => {
      clearTimeout(t)
      ac.abort()
    }
  }, [clean])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const res = addWord({
      word: clean,
      gloss: gloss.trim() || found?.gloss,
      pos: found?.pos,
      ipa: found?.ipa,
      audio: found?.audio,
      example: found?.example,
    })
    if (res.ok) {
      setNote({ kind: 'ok', text: `${res.word.word} added to My reading.` })
      setTerm('')
      setGloss('')
      setResult(null)
    } else {
      setNote({ kind: 'err', text: res.reason })
    }
  }

  if (!open) {
    return (
      <Card className="ring-hairline hue-moss gap-0 p-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press tap flex w-full cursor-pointer items-center gap-3 text-left"
        >
          <span className="tint-hue edge-hue grid size-9 shrink-0 place-items-center rounded-full border">
            <Plus className="text-hue size-4" strokeWidth={2.6} />
          </span>
          <span className="min-w-0">
            <span className="text-fg block text-sm font-semibold">Add a word</span>
            <span className="text-fg-muted mt-0.5 block text-[11.5px] leading-snug">
              From whatever you were reading. It goes into My reading.
            </span>
          </span>
        </button>
      </Card>
    )
  }

  return (
    <Card className="ring-hairline hue-moss edge-hue gap-0 border p-4">
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>Add a word</Eyebrow>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setNote(null)
          }}
          aria-label="Close"
          className="press tap text-fg-2 -mt-1 -mr-1 cursor-pointer p-1"
        >
          <X className="size-4" />
        </button>
      </div>

      <form onSubmit={submit} className="mt-3">
        <Input
          value={term}
          onChange={(e) => {
            setTerm(e.target.value)
            setNote(null)
          }}
          placeholder="The word"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="font-display bg-raised border-control text-fg placeholder:text-fg-faint h-auto rounded-[14px] px-3.5 py-2.5 text-[17px]"
        />

        {/* what the dictionary knows, offered rather than imposed */}
        {clean.length >= 3 && (
          <div className="mt-2.5 min-h-[18px]">
            {busy && !found ? (
              <span className="font-data text-fg-muted inline-flex items-center gap-2 text-[9.5px] tracking-[0.07em] uppercase">
                <span className="morph bg-fg-muted block size-2.5" /> looking it up
              </span>
            ) : found?.gloss ? (
              <p className="text-fg-2 text-[12px] leading-relaxed">
                <span className="font-data text-hue mr-1.5 text-[9.5px] tracking-[0.07em] uppercase">
                  found
                </span>
                {found.gloss}
              </p>
            ) : (
              <p className="text-fg-faint text-[11.5px] leading-relaxed">
                No dictionary entry reached. Type the meaning yourself and it saves anyway.
              </p>
            )}
          </div>
        )}

        <Input
          value={gloss}
          onChange={(e) => setGloss(e.target.value)}
          placeholder={found?.gloss ? 'Override the definition (optional)' : 'What it means'}
          className="bg-raised border-control text-fg placeholder:text-fg-faint mt-2.5 h-auto rounded-[14px] px-3.5 py-2.5 text-[13px]"
        />

        <Button
          type="submit"
          disabled={!clean}
          className="press bg-accent text-accent-fg glow-accent mt-3 h-auto w-full rounded-[16px] py-3 text-[14px] font-semibold disabled:opacity-40 disabled:shadow-none"
        >
          Add to My reading
        </Button>
      </form>

      {note && (
        <p
          className={cn(
            'fade mt-3 flex items-center gap-2 text-[12px]',
            note.kind === 'ok' ? 'text-verdigris' : 'text-orpiment',
          )}
        >
          {note.kind === 'ok' && <Check className="size-3.5" strokeWidth={3} />}
          {note.text}
        </p>
      )}
    </Card>
  )
}

const SCOPES = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'started', label: 'Started' },
] as const

type Scope = (typeof SCOPES)[number]['id']

function Library({ words, collections }: { words: Word[]; collections: Collection[] }) {
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<Scope>('all')

  const query = q.trim().toLowerCase()
  const list = words
    .filter((w) => (scope === 'mine' ? w.collection === MY_READING : true))
    .filter((w) => (scope === 'started' ? w.mastery > 0 : true))
    .filter((w) => !query || w.word.includes(query) || w.gloss.toLowerCase().includes(query))

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>Your words</Eyebrow>
        <span className="font-data text-fg-faint text-[10px]">
          {list.length.toLocaleString()} shown
        </span>
      </div>

      <div className="bg-raised border-control mt-2.5 flex items-center gap-2.5 rounded-full border px-4 py-[11px]">
        <Search className="text-fg-muted size-4 shrink-0" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${words.length.toLocaleString()} words or meanings`}
          className="text-fg placeholder:text-fg-faint h-auto min-w-0 flex-1 border-none bg-transparent p-0 text-sm shadow-none focus-visible:border-none focus-visible:ring-0"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            aria-label="Clear search"
            className="press tap text-fg-muted shrink-0 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <ToggleGroup
        type="single"
        value={scope}
        onValueChange={(v) => v && setScope(v as Scope)}
        aria-label="Filter the library"
        className="mt-2.5 gap-1.5"
      >
        {SCOPES.map((s) => (
          <ToggleGroupItem
            key={s.id}
            value={s.id}
            className={cn(
              'spring press h-auto shrink-0 border px-3 py-1.5 text-[12px]',
              'data-[state=off]:border-rule data-[state=off]:text-fg-muted data-[state=off]:rounded-[10px] data-[state=off]:bg-transparent',
              'data-[state=on]:tint-woad data-[state=on]:hover:tint-woad',
              'data-[state=on]:text-woad data-[state=on]:hover:text-woad',
              'data-[state=on]:border-woad data-[state=on]:rounded-[18px]',
            )}
          >
            {s.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="mt-3">
        {list.length === 0 ? (
          <Card className="ring-hairline gap-0 p-6 text-center">
            <p className="font-display text-fg m-0 text-[19px]">
              {query ? `Nothing matches “${q}”.` : 'Nothing here yet.'}
            </p>
            <p className="text-fg-muted mt-2 mb-0 text-[12.5px] leading-relaxed">
              {query
                ? 'Add it above and it goes straight into My reading.'
                : 'Words you add, or start learning, will show up here.'}
            </p>
          </Card>
        ) : (
          <Card className="ring-hairline gap-0 py-1">
            {list.slice(0, 300).map((w, i) => {
              const level = LEVELS[w.mastery]
              const own = isAdded(w.word)
              return (
                <div
                  key={w.word}
                  className={cn(
                    hueClass(hueOf(w)),
                    'group flex items-center gap-3 px-4 py-[11px]',
                    i > 0 && 'border-hairline border-t',
                  )}
                >
                  {level.hued ? (
                    <HueDot className="size-2" />
                  ) : (
                    <span className="bg-rule-strong inline-block size-2 shrink-0 rounded-full" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'font-display block truncate leading-tight',
                        level.hued ? 'text-hue lit-hue lit-dim' : 'text-fg-faint',
                      )}
                      style={{ fontSize: 18, fontWeight: level.weight }}
                    >
                      {w.word}
                    </span>
                    {w.gloss && (
                      <span className="text-fg-muted mt-0.5 block truncate text-[11.5px]">
                        {w.gloss}
                      </span>
                    )}
                  </span>
                  {own ? (
                    <button
                      type="button"
                      onClick={() => removeWord(w.word)}
                      aria-label={`Remove ${w.word}`}
                      className="press tap text-fg-muted hover:text-orpiment shrink-0 cursor-pointer p-1"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : (
                    <span className="font-data text-fg-muted shrink-0 text-[9.5px] tracking-[0.07em]">
                      {w.tier > 0
                        ? TIERS[w.tier].name.toUpperCase()
                        : (collectionOf(collections, w)?.name ?? 'ADDED')}
                    </span>
                  )}
                </div>
              )
            })}
            {list.length > 300 && (
              <div className="border-hairline text-fg-faint border-t px-4 py-3 text-center text-[11.5px]">
                {(list.length - 300).toLocaleString()} more — narrow the search to see them
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}

export function You({ day }: { day: number | null }) {
  const words = useWords()
  const collections = useCollections()

  return (
    <div className="pt-1">
      <header className="px-5">
        <h1 className="font-display text-fg m-0 text-[34px] leading-[1.05] font-normal tracking-[-0.02em]">
          You
        </h1>
      </header>

      <div className="mt-4 flex flex-col gap-3 px-5">
        <Standing words={words} collections={collections} day={day} />
        <AddWord />
      </div>

      <div className="mt-6 px-5">
        <Library words={words} collections={collections} />
      </div>
    </div>
  )
}
