import { useEffect, useState, useSyncExternalStore } from 'react'

import { api } from '@/lib/api'
import { type Memory, after, masteryOf } from '@/lib/memory'
import type { Collection, Grade, Mastery, Word } from '@/lib/words'

/* ============================================================
   Everything the app is currently holding.

   The server owns all of it. What is here is a copy that is changed first
   and confirmed after, so a thumb never waits on a round trip.
   ============================================================ */

/* ---------- who is using the app ----------
   Mirrors the server's UserType. A guest is a real kind of account, not
   the absence of one — the server creates a `guest_xxxxx` row and issues
   the same session cookie a member gets, so progress has somewhere to
   live and can be claimed later by adding an email. */

export type AccountType = 'GUEST' | 'MEMBER' | 'ADMIN'

export type Account = {
  id: string
  type: AccountType
  email: string | null
  displayName: string | null
}

/* A guest has no email and no password, so signing out would normally lose
   the account for good. We keep just enough in localStorage to offer it
   back by name on the way in. The token is only worth anything while the
   account is still a guest — claiming it invalidates this server-side. */
export type RememberedGuest = { id: string; name: string; token: string }

const REMEMBERED_KEY = 'lexe.me/guest'

function readRemembered(): RememberedGuest | null {
  try {
    const raw = localStorage.getItem(REMEMBERED_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<RememberedGuest>
    return typeof value.id === 'string' && typeof value.name === 'string' &&
      typeof value.token === 'string'
      ? { id: value.id, name: value.name, token: value.token }
      : null
  } catch {
    /* private windows and blocked storage both land here; the app just
       forgets guests instead of breaking */
    return null
  }
}

function writeRemembered(guest: RememberedGuest | null) {
  try {
    if (guest) localStorage.setItem(REMEMBERED_KEY, JSON.stringify(guest))
    else localStorage.removeItem(REMEMBERED_KEY)
  } catch {
    /* nothing to do: the session still works, it just will not be offered back */
  }
}

/** What the learner has committed to. Lives on the server, so it follows
    the account to another device. */
export type Journey = {
  collection: string
  /** new words a day, when there is no exam date to set the pace */
  daily: number
  startedAt: string
  /** YYYY-MM-DD, or null if nothing is booked */
  examOn: string | null
}

/** One day of the learner's journey: 24 hours from when it opened, not a
    calendar date, so nobody's evening is cut in half at midnight. */
export type Session = {
  dayNumber: number
  /** the date it opened, for labelling only */
  day: string
  collection: string
  reviewed: number
  held: number
  slipped: number
  startedAt: string
  endsAt: string
}

type State = {
  account: Account | null
  journey: Journey | null
  /** every sitting, newest first */
  sessions: Session[]
  /** the guest this browser can offer to sign back in as */
  remembered: RememberedGuest | null
  words: Word[]
  collections: Collection[]
  /** true once the API has answered, however it answered */
  loaded: boolean
  /** the API could not be reached at all */
  unreachable: boolean
  /** the server no longer knew the session while somebody was studying */
  lapsed: boolean
  /** grades given but not yet saved on the server */
  unsaved: number
}

const EMPTY: State = {
  account: null,
  journey: null,
  sessions: [],
  remembered: null,
  words: [],
  collections: [],
  loaded: false,
  unreachable: false,
  lapsed: false,
  unsaved: 0,
}

let state: State = { ...EMPTY, remembered: readRemembered() }

const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

const read = () => state

export const useStore = () => useSyncExternalStore(subscribe, read, read)

/** A clock the render can read. Words fall due while the tab sits open. */
export function useNow(everyMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

const patchWord = (id: string, patch: Partial<Word>) =>
  set({ words: state.words.map((w) => (w.id === id ? { ...w, ...patch } : w)) })

const send = (path: string, method: string, body?: unknown) =>
  api(path, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })

/** The server explains itself in `message`; prefer that to a status. */
const reasonFrom = (r: Response, otherwise: string) =>
  r
    .json()
    .then((b: { message?: unknown }) => (typeof b.message === 'string' ? b.message : otherwise))
    .catch(() => otherwise)

/* ---------- the journey ---------- */

export async function startJourney(collection: string, daily: number): Promise<boolean> {
  const r = await send('/api/journey', 'POST', { collection, daily }).catch(() => null)
  if (!r?.ok) return false
  set({ journey: (await r.json()) as Journey })
  return true
}

export async function updateJourney(patch: {
  daily?: number
  examOn?: string | null
}): Promise<void> {
  const current = state.journey
  if (!current) return
  set({ journey: { ...current, ...patch } })
  const r = await send('/api/journey', 'PATCH', {
    collection: current.collection,
    ...patch,
  }).catch(() => null)
  if (r?.ok) set({ journey: (await r.json()) as Journey })
  else set({ journey: current })
}

/* ---------- grading ----------
   A grade is applied here at once and put in an outbox. The outbox is sent
   in order, one at a time, and survives a reload, so a tunnel or a server
   that is still waking up costs nothing.

   Each grade is kept under the account that gave it and only ever sent for
   that account, so a lapsed session or somebody else signing in on the same
   device does not lose it or credit it to the wrong person. */

type Pending = { word: string; grade: Grade; collection?: string; account: string }

type Graded = { word: string; mastery: Mastery; memory: Memory; session: Session }

const OUTBOX_KEY = 'lexe.me/outbox'

function readOutbox(): Pending[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]')
    return Array.isArray(value) ? (value as Pending[]) : []
  } catch {
    return []
  }
}

let outbox = readOutbox()

function writeOutbox(next: Pending[]) {
  outbox = next
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(next))
  } catch {
    /* blocked storage: the grades still go out while the tab is open */
  }
  set({ unsaved: waitingFor(state.account).length })
}

const waitingFor = (account: Account | null) =>
  account ? outbox.filter((p) => p.account === account.id) : []

function putSession(session: Session) {
  const rest = state.sessions.filter(
    (s) => !(s.dayNumber === session.dayNumber && s.collection === session.collection),
  )
  set({
    sessions: [session, ...rest].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)),
  })
}

let sending: Promise<void> | null = null

/** Sends whatever is waiting. Safe to call at any time. */
export function flush(): Promise<void> {
  sending ??= (async () => {
    for (;;) {
      const next = waitingFor(state.account)[0]
      if (!next) break
      const r = await send('/api/progress', 'POST', next).catch(() => null)
      /* unreachable or unwell: keep it, and try again later */
      if (!r || r.status >= 500 || r.status === 429) break
      /* the session lapsed: ask for the sign-in again and send it then */
      if (r.status === 401) {
        set({ account: null, lapsed: true })
        break
      }
      if (r.ok) {
        const saved = (await r.json()) as Graded
        /* a later grade for the same word may already be showing */
        if (!waitingFor(state.account).some((p) => p !== next && p.word === saved.word)) {
          patchWord(saved.word, { mastery: saved.mastery, memory: saved.memory })
        }
        putSession(saved.session)
      }
      writeOutbox(outbox.filter((p) => p !== next))
    }
  })().finally(() => {
    sending = null
  })
  return sending
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush())
  setInterval(() => outbox.length && void flush(), 20_000)
}

/** Records a grade. The word moves now; the server hears about it next. */
export function grade(word: Word, given: Grade): void {
  const memory = after(word.memory, given)
  patchWord(word.id, { memory, mastery: masteryOf(memory.stability) })
  if (!state.account) return
  writeOutbox([
    ...outbox,
    {
      word: word.id,
      grade: given,
      collection: state.journey?.collection,
      account: state.account.id,
    },
  ])
  void flush()
}

/** Takes the last grade back. `before` is the word as it was. */
export async function undoGrade(before: Word): Promise<void> {
  patchWord(before.id, { memory: before.memory, mastery: before.mastery })
  await sending
  const last = waitingFor(state.account).at(-1)
  if (last?.word === before.id) {
    /* it never left the device */
    writeOutbox(outbox.filter((p) => p !== last))
    return
  }
  const r = await send('/api/progress/undo', 'POST').catch(() => null)
  if (!r?.ok) return void reload()
  const saved = (await r.json()) as Graded
  patchWord(saved.word, { mastery: saved.mastery, memory: saved.memory })
  putSession(saved.session)
}

/* ---------- questions inside a sitting ---------- */

export type PracticeQuestion = {
  word: string
  kind: 'COMPLETION' | 'EQUIVALENCE'
  stem: string
  pick: number
  options: { id: string; text: string; correct: boolean; why: string }[]
}

/** Exam-style questions for the words that have any. Best effort: a word
    without one is asked for in its own example sentence instead. */
export async function practiceFor(words: string[]): Promise<PracticeQuestion[]> {
  if (!words.length) return []
  const r = await send('/api/practice', 'POST', { words }).catch(() => null)
  return r?.ok ? ((await r.json()) as PracticeQuestion[]) : []
}

/* ---------- what the learner adds to a word ---------- */

export async function saveNote(word: Word, note: string): Promise<boolean> {
  const r = await send(`/api/words/${word.id}/note`, 'PUT', { note }).catch(() => null)
  if (!r?.ok) return false
  patchWord(word.id, { note })
  return true
}

export async function saveSentence(word: Word, text: string, given: Grade): Promise<boolean> {
  const r = await send(`/api/words/${word.id}/sentences`, 'POST', { text, grade: given }).catch(
    () => null,
  )
  if (!r?.ok) return false
  patchWord(word.id, { mine: text })
  return true
}

export async function ask(
  word: { word: string; pos: string; senses: string[] },
  question: string,
): Promise<{ answer: string } | { error: string }> {
  const r = await send('/api/compose/ask', 'POST', { ...word, question }).catch(() => null)
  if (!r) return { error: 'Could not reach the server. Check your connection and ask again.' }
  if (!r.ok) return { error: await reasonFrom(r, 'That did not work. Ask again in a moment.') }
  return (await r.json()) as { answer: string }
}

/* ---------- signing in ---------- */

function remember(guest: RememberedGuest | null) {
  writeRemembered(guest)
  set({ remembered: guest })
}

export type AuthResult = { ok: true } | { ok: false; reason: string }

/** One tap: the server mints a guest account and signs it in. Nothing to
    fill in and nothing to verify, but it is a real account. */
export const continueAsGuest = () => auth('guest', {})

/** Sign back in as the guest this browser remembers. */
export async function resumeGuest(): Promise<AuthResult> {
  const guest = state.remembered
  if (!guest) return { ok: false, reason: 'There is no guest to come back to.' }
  const res = await auth('guest/resume', { token: guest.token })
  /* the account is gone or has been claimed; stop offering it */
  if (!res.ok) remember(null)
  return res
}

/** Attach an email and password to the guest you already are. The server
    keeps the same row, so every word already graded comes with you. */
export async function claimAccount(email: string, password: string): Promise<AuthResult> {
  const res = await auth('claim', { email: email.trim().toLowerCase(), password })
  /* it is a member now; there is no guest left to offer on the way back in */
  if (res.ok) remember(null)
  return res
}

async function auth(path: string, body: unknown): Promise<AuthResult> {
  try {
    const r = await api(`/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) {
      /* the server explains itself in `message`; prefer that to a status */
      const said = await r
        .json()
        .then((b: { message?: unknown }) => (typeof b.message === 'string' ? b.message : null))
        .catch(() => null)
      return { ok: false, reason: said ?? `The server refused that (${r.status}).` }
    }
    const account = (await r.json()) as Account & { resumeToken?: string }
    set({ account, lapsed: false, unsaved: waitingFor(account).length })
    if (account.type === 'GUEST' && account.resumeToken) {
      remember({
        id: account.id,
        name: account.displayName ?? 'guest',
        token: account.resumeToken,
      })
    }
    await reload()
    return { ok: true }
  } catch {
    return { ok: false, reason: 'Could not reach the server. Check it is running and try again.' }
  }
}

export const signIn = (email: string, password: string) => auth('login', { email, password })
export const signUp = (email: string, password: string) => auth('register', { email, password })

/** Ends the session at both ends. Without the server call the cookie
    outlives the click and the next load signs you straight back in.

    A remembered guest deliberately survives this, so the way back in can
    offer their name rather than minting a stranger. */
export async function signOut(): Promise<void> {
  await flush()
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
  /* drop the words too: their mastery belonged to whoever just left */
  set({ ...EMPTY, loaded: state.loaded, remembered: state.remembered })
  await reload()
}

/** Forget the remembered guest without signing anyone in. */
export function forgetGuest() {
  remember(null)
}

/* ---------- the quiz ----------
   Questions arrive with no hint of which option is right; that comes back
   only when an answer is marked, along with what each option actually
   means. Nothing here calls a model: marking is set comparison, and the
   explanations were written at the same time as the question. */

export type QuizOption = { id: string; text: string }

export type QuizQuestion = {
  id: string
  word: string
  headword: string
  kind: 'COMPLETION' | 'EQUIVALENCE'
  stem: string
  /** how many options to pick: one, or two for equivalence */
  pick: number
  options: QuizOption[]
}

export type Quiz = {
  attempt: string
  dayNumber: number
  total: number
  questions: QuizQuestion[]
}

export type Marked = {
  correct: boolean
  /** the option ids that were right */
  answer: string[]
  /** option id -> why it is right, or what it actually means */
  why: Record<string, string>
  progress: { correct: number; answered: number; total: number }
  /** the word's new standing, when getting it wrong sent it back */
  mastery: number | null
}

/** Questions over one day's words, or with null over every word met. */
export async function startQuiz(dayNumber: number | null): Promise<Quiz | { error: string }> {
  try {
    const r = await api(`/api/quiz/${dayNumber ?? 'met'}`, { method: 'POST' })
    if (!r.ok) {
      const said = await r
        .json()
        .then((b: { message?: unknown }) => (typeof b.message === 'string' ? b.message : null))
        .catch(() => null)
      return { error: said ?? 'The quiz could not be started.' }
    }
    return (await r.json()) as Quiz
  } catch {
    return { error: 'Could not reach the server.' }
  }
}

export async function answerQuestion(
  attempt: string,
  question: string,
  chosen: string[],
): Promise<Marked | null> {
  try {
    const r = await api(`/api/quiz/answer/${attempt}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, chosen }),
    })
    return r.ok ? ((await r.json()) as Marked) : null
  } catch {
    return null
  }
}

export async function finishQuiz(attempt: string): Promise<void> {
  try {
    await api(`/api/quiz/finish/${attempt}`, { method: 'POST' })
  } catch {
    /* the attempt stays open; every answer was already recorded */
  }
  /* mastery moved while answering, so the wall and the counts need refreshing */
  await reload()
}

/* ---------- adding a word ---------- */

export type Draft = {
  word: string
  gloss?: string
  pos?: string
  ipa?: string
  audio?: string
  example?: string
}

export type AddResult = { ok: true; word: Word } | { ok: false; reason: string }

/** Adds a word to your own list, which the server makes on first use. */
export async function addWord(draft: Draft): Promise<AddResult> {
  const word = draft.word.trim().toLowerCase()
  if (!word) return { ok: false, reason: 'Type a word first.' }
  if (!/^[a-z][a-z' -]*$/.test(word)) return { ok: false, reason: 'Use letters only.' }
  if (state.words.some((w) => w.word === word)) {
    return { ok: false, reason: `${word} is already in your sky.` }
  }
  const r = await send('/api/words', 'POST', { ...draft, word }).catch(() => null)
  if (!r) return { ok: false, reason: 'Could not reach the server. Nothing was added.' }
  if (!r.ok) return { ok: false, reason: await reasonFrom(r, 'That word could not be added.') }
  const saved = (await r.json()) as Word
  set({ words: [...state.words, saved] })
  /* the first one creates the collection it lives in, so pick that up */
  if (!state.collections.some((c) => c.id === saved.collection)) await reload()
  return { ok: true, word: saved }
}

/** Whether a word is one the learner added, rather than a shared one. */
export const isOwn = (word: Word) =>
  state.collections.some((c) => c.own && c.id === word.collection)

export async function removeWord(word: Word): Promise<boolean> {
  const r = await send(`/api/words/${word.id}`, 'DELETE').catch(() => null)
  if (!r?.ok) return false
  set({ words: state.words.filter((w) => w.id !== word.id) })
  return true
}

/* ---------- looking a word up ----------
   Best effort. The dictionary fills in what it knows so the learner does
   not have to type a definition; when it is unreachable the add still
   goes through with whatever they typed. */

export async function lookUp(word: string, signal?: AbortSignal): Promise<Draft | null> {
  try {
    const r = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`,
      { signal },
    )
    if (!r.ok) return null
    const json = (await r.json()) as {
      phonetic?: string
      phonetics?: { text?: string; audio?: string }[]
      meanings?: { partOfSpeech?: string; definitions?: { definition?: string; example?: string }[] }[]
    }[]
    const ph = json.flatMap((e) => e.phonetics ?? [])
    const meaning = json.flatMap((e) => e.meanings ?? [])[0]
    const def = meaning?.definitions?.[0]
    const POS_SHORT: Record<string, string> = { adjective: 'adj', verb: 'verb', noun: 'noun' }
    return {
      word,
      ipa:
        ph.find((p) => p.audio && p.text)?.text ??
        ph.find((p) => p.text)?.text ??
        json.find((e) => e.phonetic)?.phonetic ??
        '',
      audio: ph.find((p) => p.audio)?.audio ?? '',
      pos: POS_SHORT[meaning?.partOfSpeech ?? ''] ?? meaning?.partOfSpeech ?? '',
      gloss: def?.definition ?? '',
      example: def?.example ?? '',
    }
  } catch {
    return null
  }
}

/* ---------- filling the store from the API ---------- */

type Bootstrap = Pick<State, 'collections' | 'words' | 'journey' | 'sessions'>

const library = () =>
  api('/api/bootstrap')
    .then((r) => (r.ok ? (r.json() as Promise<Bootstrap>) : null))
    .catch(() => null)

export async function load(): Promise<void> {
  set({ unreachable: false })
  const [got, account] = await Promise.all([
    library(),
    api('/api/auth/me')
      .then((r) => (r.ok ? (r.json() as Promise<Account | null>) : null))
      .catch(() => null),
  ])
  set({ ...got, account, loaded: got !== null, unreachable: got === null, unsaved: waitingFor(account).length })
  if (account) void flush()
}

/** Re-fetch, so what is shown reflects who is asking. */
export async function reload(): Promise<void> {
  await flush()
  const got = await library()
  if (got) set({ ...got, loaded: true })
}
