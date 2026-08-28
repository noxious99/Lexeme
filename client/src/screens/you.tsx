import type * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'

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
  type Account,
  type Draft,
  addWord,
  claimAccount,
  isAdded,
  lookUp,
  removeWord,
  signOut,
  useAccount,
  useCollections,
  useSessions,
  useWords,
  type Session,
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

const MIN_PASSWORD = 8

/* A guest is one email away from a real account, and the row never changes,
   so nothing they have learned is at stake. The form says so plainly —
   the usual reason people refuse to sign up is fear of starting over. */
function ClaimAccount({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const ready = emailOk && password.length >= MIN_PASSWORD && !busy

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError(null)
    const res = await claimAccount(email, password)
    if (!res.ok) setError(res.reason)
    setBusy(false)
  }

  if (!open) {
    return (
      <Card className="ring-hairline hue-verdigris edge-hue gap-0 border p-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press tap flex w-full cursor-pointer items-center gap-3 text-left"
        >
          <span className="tint-hue edge-hue grid size-9 shrink-0 place-items-center rounded-full border">
            <ShieldCheck className="text-hue size-4" />
          </span>
          <span className="min-w-0">
            <span className="text-fg block text-sm font-semibold">Make this account permanent</span>
            <span className="text-fg-muted mt-0.5 block text-[11.5px] leading-snug">
              Add an email and password. {name} keeps everything it has learned.
            </span>
          </span>
        </button>
      </Card>
    )
  }

  return (
    <Card className="ring-hairline hue-verdigris edge-hue gap-0 border p-4">
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>Make it permanent</Eyebrow>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setError(null)
          }}
          aria-label="Close"
          className="press tap text-fg-2 -mt-1 -mr-1 cursor-pointer p-1"
        >
          <X className="size-4" />
        </button>
      </div>

      <p className="text-fg-muted mt-2 text-[11.5px] leading-relaxed">
        Nothing is copied or reset — {name} becomes your account, with the same progress.
      </p>

      <form onSubmit={submit} className="mt-3">
        <Input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
          }}
          placeholder="you@example.com"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          className="bg-raised border-control text-fg placeholder:text-fg-faint h-auto rounded-[14px] px-3.5 py-2.5 text-[14px]"
        />
        <div className="relative mt-2.5">
          <Input
            type={reveal ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
            placeholder={`Password, ${MIN_PASSWORD} characters or more`}
            autoComplete="new-password"
            className="bg-raised border-control text-fg placeholder:text-fg-faint h-auto rounded-[14px] py-2.5 pr-11 pl-3.5 text-[14px]"
          />
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            className="press tap text-fg-muted hover:text-fg absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer"
          >
            {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>

        <Button
          type="submit"
          disabled={!ready}
          className="press bg-accent text-accent-fg glow-accent mt-3 h-auto w-full gap-2 rounded-[16px] py-3 text-[14px] font-semibold disabled:opacity-40 disabled:shadow-none"
        >
          {busy ? (
            <>
              <span className="morph bg-accent-fg block size-[14px]" /> Saving your account
            </>
          ) : (
            'Save the account'
          )}
        </Button>
      </form>

      {error && (
        <p className="fade text-orpiment mt-3 text-[12px] leading-relaxed">{error}</p>
      )}
    </Card>
  )
}

function Identity({ account }: { account: Account }) {
  const guest = account.type === 'GUEST'
  const label = account.displayName ?? account.email ?? 'Guest'

  return (
    <Card className="ring-hairline gap-0 p-4">
      <div className="flex items-center gap-3">
        <span className="tint-woad edge-woad grid size-10 shrink-0 place-items-center rounded-full border">
          <UserRound className="text-woad size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-fg truncate text-sm font-semibold">{label}</div>
          <div className="text-fg-muted mt-0.5 text-[11.5px]">
            {guest ? 'Guest account — no email attached yet' : 'Signed in'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label={guest ? 'End guest session' : 'Sign out'}
          className="press tap text-fg-muted hover:text-fg shrink-0 cursor-pointer p-1.5"
        >
          <LogOut className="size-4" />
        </button>
      </div>

      {guest && (
        <p className="border-hairline text-fg-faint mt-3.5 border-t pt-3.5 text-[11.5px] leading-relaxed">
          Your progress is saved against this guest account, and this browser will offer it back
          if you sign out. Add an email below to keep it anywhere.
        </p>
      )}
    </Card>
  )
}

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
  const mine = words.filter((w) => isAdded(w)).length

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
  const [saving, setSaving] = useState(false)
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

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    const res = await addWord({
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
    setSaving(false)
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
          disabled={!clean || saving}
          className="press bg-accent text-accent-fg glow-accent mt-3 h-auto w-full rounded-[16px] py-3 text-[14px] font-semibold disabled:opacity-40 disabled:shadow-none"
        >
          {saving ? 'Adding' : 'Add to My reading'}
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

/* What you actually did, day by day. Streaks are counted on days you sat
   down at all, not on finishing — a five-word evening still counts, and a
   tracker that punishes a short day teaches people to skip it. */
/** The date the sitting opened, for the row's subtitle. */
function dateLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}

/** Consecutive days of the journey actually sat, counting back from the
    latest. A sitting opened but never reviewed in does not count, and the
    live one not being finished yet must not break a run still alive. */
function streakOf(sessions: Session[]): number {
  const sat = sessions.filter((s) => s.reviewed > 0).map((s) => s.dayNumber)
  if (!sat.length) return 0
  const days = new Set(sat)
  let streak = 0
  for (let n = Math.max(...sat); n > 0 && days.has(n); n--) streak++
  return streak
}

function Sitting({ session, onQuiz }: { session: Session; onQuiz: (day: number) => void }) {
  const total = session.held + session.slipped
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-fg text-[13px] font-medium">Day {session.dayNumber}</span>
        <span className="font-data text-fg-muted text-[10px]">
          {dateLabel(session.day)} &middot; {session.reviewed} word
          {session.reviewed === 1 ? '' : 's'}
          {session.finished ? '' : ' \u00b7 unfinished'}
        </span>
      </div>

      {/* held against slipped, at a glance */}
      <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {session.held > 0 && (
          <div
            className="bg-verdigris"
            style={{ width: `${(session.held / Math.max(1, total)) * 100}%` }}
          />
        )}
        {session.slipped > 0 && (
          <div
            className="bg-orpiment"
            style={{ width: `${(session.slipped / Math.max(1, total)) * 100}%` }}
          />
        )}
        {total === 0 && <div className="bg-sunken w-full" />}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <span className="font-data text-verdigris text-[9.5px] tracking-[0.07em] uppercase">
          {session.held} held
        </span>
        <span className="font-data text-orpiment text-[9.5px] tracking-[0.07em] uppercase">
          {session.slipped} slipped
        </span>
        {session.planned > 0 && (
          <span className="font-data text-fg-faint text-[9.5px] tracking-[0.07em] uppercase">
            of {session.planned} planned
          </span>
        )}
      </div>

      {/* A sitting stays quizzable for good, and the questions differ each
          time — which is the point of coming back to an old one. */}
      <button
        type="button"
        onClick={() => onQuiz(session.dayNumber)}
        className="press tap hue-woad tint-hue edge-hue text-hue mt-3 w-full cursor-pointer rounded-[12px] border py-2 text-[12px] font-medium"
      >
        Quiz these {session.reviewed} again
      </button>
    </div>
  )
}

/* The latest sitting is what you want to see; the ones behind it are for
   when you go looking. So they fold away behind a count rather than making
   the screen scroll past a month of history to reach the library. */
function History({ sessions, onQuiz }: { sessions: Session[]; onQuiz: (day: number) => void }) {
  const [open, setOpen] = useState(false)
  const sat = sessions.filter((s) => s.reviewed > 0)
  const streak = streakOf(sessions)
  const [latest, ...earlier] = sat

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <Eyebrow>Sittings</Eyebrow>
        {streak > 0 && (
          <span className="font-data text-verdigris text-[10px] tracking-[0.07em] uppercase">
            {streak} day{streak === 1 ? '' : 's'} running
          </span>
        )}
      </div>

      {sat.length === 0 ? (
        <Card className="ring-hairline mt-2.5 gap-0 p-5 text-center">
          <p className="text-fg-muted text-[12.5px] leading-relaxed">
            Nothing yet. Every session you sit shows up here, with what held and what slipped.
          </p>
        </Card>
      ) : (
        <Card className="ring-hairline mt-2.5 gap-0 py-1">
          <Sitting session={latest} onQuiz={onQuiz} />

          {earlier.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="press tap border-hairline text-fg-2 hover:bg-sunken flex w-full cursor-pointer items-center justify-between border-t px-4 py-3 text-left"
              >
                <span className="text-[12.5px] font-medium">
                  {open
                    ? 'Hide earlier sittings'
                    : `${earlier.length} earlier sitting${earlier.length === 1 ? '' : 's'}`}
                </span>
                <ChevronDown
                  className={cn(
                    'text-fg-muted size-4 transition-transform duration-200',
                    open && 'rotate-180',
                  )}
                />
              </button>

              {open && (
                <div className="fade">
                  {earlier.map((s) => (
                    <div key={s.collection + s.dayNumber} className="border-hairline border-t">
                      <Sitting session={s} onQuiz={onQuiz} />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </section>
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
    .filter((w) => (scope === 'mine' ? isAdded(w) : true))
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

export function You({ day, onQuiz }: { day: number | null; onQuiz: (day: number) => void }) {
  const words = useWords()
  const collections = useCollections()
  const account = useAccount()
  const sessions = useSessions()

  return (
    <div className="pt-1">
      <header className="px-5">
        <h1 className="font-display text-fg m-0 text-[34px] leading-[1.05] font-normal tracking-[-0.02em]">
          You
        </h1>
      </header>

      <div className="mt-4 flex flex-col gap-3 px-5">
        {account && <Identity account={account} />}
        {account?.type === 'GUEST' && (
          <ClaimAccount name={account.displayName ?? 'This account'} />
        )}
        <Standing words={words} collections={collections} day={day} />
        <AddWord />
      </div>

      <div className="mt-6 px-5">
        <History sessions={sessions} onQuiz={onQuiz} />
      </div>

      <div className="mt-6 px-5">
        <Library words={words} collections={collections} />
      </div>
    </div>
  )
}
