import { useEffect, useState, useSyncExternalStore } from 'react'

import { api } from '@/lib/api'
import { nextMastery, type Collection, type Mastery, type Miss, type Root, type Word } from '@/lib/words'

/* ============================================================
   Everything the app is currently holding.

   The lists start empty and are filled by `hydrate()` once the API
   answers. Until the server has routes, the app runs on nothing — every
   screen is written to say so rather than to assume rows exist.

   Words the learner adds live on top of whatever was fetched, because
   the library screen adds them and Today and Drill have to see them.
   Nothing here survives a reload.
   ============================================================ */

/** Your own reading list, as opposed to a shared collection. The server
    creates it the first time you add a word, so it may not exist yet. */
export const ownCollection = () => snapshot.collections.find((c) => c.own) ?? null

/** Marks a word that never reached the server — only when the add failed. */
const LOCAL_ID_PREFIX = 'local:'
export const isLocalWord = (word: Word) => word.id.startsWith(LOCAL_ID_PREFIX)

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

/** One place in the sitting's frozen queue, and what was said about it. */
export type QueueEntry = { word: string; grade: 'miss' | 'hard' | 'good' | 'easy' | null }

/** An earlier sitting, reopened to be finished. */
export type Resumed = { dayNumber: number; planned: number; queue: QueueEntry[] }

/** What the learner has committed to. Lives on the server, so it survives a
    reload and follows the account to another device. */
export type Journey = {
  collection: string
  daily: number
  /** ISO date; day 1 of this journey */
  startedAt: string
  /** how far into today's queue the drill had got */
  position: number
  /** the tier the session was filtered to, or null for all of them */
  tier: number | null
}

/** One sitting: the one in progress, or one already behind you. A sitting
    is a day of the learner's journey — 24 hours from when it opened — not
    a calendar date, so nobody's evening is cut in half at midnight. */
export type Session = {
  /** 1 for the first sitting of this collection, then up */
  dayNumber: number
  /** the date it opened, for labelling only */
  day: string
  collection: string
  tier: number | null
  planned: number
  /** how many words it actually froze — what can be reopened. Fewer than
      planned for a sitting that never saved its queue. */
  queued?: number
  position: number
  reviewed: number
  held: number
  slipped: number
  finished: boolean
  startedAt: string
  /** when this sitting stops being the current one */
  endsAt: string
}

type State = {
  account: Account | null
  journey: Journey | null
  /** every sitting, newest first */
  sessions: Session[]
  /** the live sitting's frozen queue in order, with the grade given to
      each so far — what the drill walks, forwards and back */
  queue: QueueEntry[]
  /** an earlier, unfinished sitting the learner has opened to finish off,
      with its own frozen queue. Separate from `queue`: today's day is not
      abandoned to go back and mop up an earlier one. */
  resumed: Resumed | null
  /** every word already handed out in some sitting — what the next day is
      chosen against, so it is never an arithmetic guess */
  served: string[]
  /** the guest this browser can offer to sign back in as */
  remembered: RememberedGuest | null
  words: Word[]
  collections: Collection[]
  roots: Root[]
  misses: Miss[]
  /** true once the API has answered, however it answered */
  loaded: boolean
}

const EMPTY: State = {
  account: null,
  journey: null,
  sessions: [],
  queue: [],
  resumed: null,
  served: [],
  remembered: null,
  words: [],
  collections: [],
  roots: [],
  misses: [],
  loaded: false,
}

let fetched: State = { ...EMPTY, remembered: readRemembered() }
let added: Word[] = []
let snapshot: State = EMPTY

const listeners = new Set<() => void>()

function publish() {
  snapshot = added.length ? { ...fetched, words: [...fetched.words, ...added] } : fetched
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

const read = () => snapshot

export function useStore() {
  return useSyncExternalStore(subscribe, read, read)
}

/** The full list: whatever the API gave us plus anything added this session. */
export function useWords() {
  return useStore().words
}

export function useCollections() {
  return useStore().collections
}

export function useAccount() {
  return useStore().account
}

export function useJourney() {
  return useStore().journey
}

export function useSessions() {
  return useStore().sessions
}

/** Every word already handed out, for choosing the next day's. */
export function useServed(): ReadonlySet<string> {
  const { served } = useStore()
  return new Set(served)
}

/** The frozen queue of the live sitting, as Word objects in order. */
export function useQueue(): Word[] {
  const { queue, words } = useStore()
  const byId = new Map(words.map((w) => [w.id, w]))
  return queue.map((q) => byId.get(q.word)).filter((w): w is Word => Boolean(w))
}

/** What was already said about each word in the live sitting. */
export function useGiven(): Record<string, 'miss' | 'hard' | 'good' | 'easy'> {
  const { queue } = useStore()
  return Object.fromEntries(
    queue.filter((q) => q.grade).map((q) => [q.word, q.grade!]),
  )
}

/**
 * A clock the render can read.
 *
 * A sitting lapses 24 hours after it opened, and that boundary can be
 * crossed with the tab sitting open — so liveness has to come from state
 * that ticks, not from `Date.now()` read during render, which would keep
 * showing a session that has already ended.
 */
export function useNow(everyMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

/** The sitting still inside its 24 hours, if there is one. A lapsed one
    never counts: the queue it indexed into no longer exists. */
export function useLiveSession(): Session | null {
  const { sessions, journey } = useStore()
  const now = useNow()
  if (!journey) return null
  const latest = sessions.find((s) => s.collection === journey.collection)
  if (!latest) return null
  return Date.parse(latest.endsAt) > now ? latest : null
}

/**
 * The sittings behind the one in hand, newest first — finished or not.
 *
 * A journey moves on whether or not a day was completed, so this is both
 * the record of what happened and the only way back into a day that was
 * left part-way.
 *
 * Every sitting that anything happened in is listed, including one that
 * never froze a queue — a word can be graded without a queue ever being
 * opened, and such a day still counted towards the day number. Leaving it
 * out made the header disagree with the list: day 3, with one day behind
 * it. Only a sitting where nothing at all happened is dropped.
 */
export function usePastSessions(): Session[] {
  const { sessions, journey } = useStore()
  const now = useNow()
  if (!journey) return []
  /* the journey in hand only: day numbers are counted per collection, so
     mixing two of them would offer to finish a day that is not this one's */
  const mine = sessions.filter((s) => s.collection === journey.collection)
  const live = mine.find((s) => Date.parse(s.endsAt) > now)
  return mine
    .filter((s) => s !== live && (s.planned > 0 || s.reviewed > 0))
    .sort((a, b) => b.dayNumber - a.dayNumber)
}

/** The earlier sitting currently being finished off, if any. */
export function useResumed(): Resumed | null {
  return useStore().resumed
}

/** That sitting's frozen queue, as Word objects in its own order. */
export function useResumedQueue(): Word[] {
  const { resumed, words } = useStore()
  if (!resumed) return []
  const byId = new Map(words.map((w) => [w.id, w]))
  return resumed.queue.map((q) => byId.get(q.word)).filter((w): w is Word => Boolean(w))
}

/** What was already said in the sitting being finished off. */
export function useResumedGiven(): Record<string, 'miss' | 'hard' | 'good' | 'easy'> {
  const { resumed } = useStore()
  return Object.fromEntries(
    (resumed?.queue ?? []).filter((q) => q.grade).map((q) => [q.word, q.grade!]),
  )
}

/** The guest this browser remembers, for the way back in. */
export function useRememberedGuest() {
  return useStore().remembered
}

/** Called once the API answers. Replaces the fetched half, keeps additions. */
export function hydrate(next: Partial<Omit<State, 'loaded'>>) {
  fetched = { ...fetched, ...next, loaded: true }
  publish()
}

/* ---------- signing in ---------- */

function setAccount(account: Account | null) {
  fetched = { ...fetched, account }
  publish()
}

/* ---------- the journey ----------
   Written through to the server rather than held here, so a reload and a
   second device both see the same commitment. The local copy is updated
   first so the screen does not wait on the round trip. */

function setJourney(journey: Journey | null) {
  fetched = { ...fetched, journey }
  publish()
}

async function writeJourney(
  method: 'POST' | 'PATCH',
  body: Record<string, unknown>,
): Promise<Journey | null> {
  try {
    const r = await api('/api/journey', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) return null
    return (await r.json()) as Journey
  } catch {
    return null
  }
}

/** Commit to a collection. Reopening one already started keeps its day count. */
export async function startJourney(collection: string, daily: number): Promise<Journey | null> {
  /* optimistic: the screen changes now, the server catches up */
  const local: Journey = {
    collection,
    daily,
    startedAt: fetched.journey?.collection === collection
      ? fetched.journey.startedAt
      : new Date().toISOString(),
    position: fetched.journey?.collection === collection ? fetched.journey.position : 0,
    tier: fetched.journey?.collection === collection ? fetched.journey.tier : null,
  }
  setJourney(local)
  const saved = await writeJourney('POST', { collection, daily })
  if (saved) setJourney(saved)
  return saved ?? local
}

/** The rate, or how far into today's queue the drill has got. */
export async function updateJourney(patch: {
  daily?: number
  position?: number
  tier?: number | null
}): Promise<void> {
  const current = fetched.journey
  if (!current) return
  setJourney({ ...current, ...patch })
  const saved = await writeJourney('PATCH', { collection: current.collection, ...patch })
  if (saved) setJourney(saved)
}

/** Leaving the collection behind, without ending the session. */
export function clearJourney() {
  setJourney(null)
}

/* ---------- the day's sitting ---------- */

function putSession(session: Session) {
  const rest = fetched.sessions.filter(
    (s) => !(s.dayNumber === session.dayNumber && s.collection === session.collection),
  )
  fetched = {
    ...fetched,
    sessions: [session, ...rest].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)),
  }
  publish()
}

/**
 * Open the sitting, handing the server the queue in order.
 *
 * The server freezes that list, and the drill then walks the frozen copy
 * rather than a queue recomputed from live mastery — which used to drop a
 * word the moment it reached mastered and skip the next one.
 */
export async function openSession(
  collection: string,
  tier: number | null,
  words: string[],
): Promise<Session | null> {
  try {
    const r = await api('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection, tier, words }),
    })
    if (!r.ok) return null
    const session = (await r.json()) as Session
    putSession(session)
    /* the queue we just handed over is now the frozen one */
    fetched = { ...fetched, queue: words.map((word) => ({ word, grade: null })) }
    publish()
    return session
  } catch {
    return null
  }
}

/** Mark today's queue as worked through. */
export async function endSession(collection: string): Promise<void> {
  try {
    const r = await api('/api/session/end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection }),
    })
    if (r.ok) {
      const session = (await r.json()) as Session | null
      if (session) putSession(session)
    }
  } catch {
    /* the sitting stays open; nothing is lost */
  }
}

/**
 * Record one graded word. The word's new standing is applied locally first
 * so the wall moves as you tap, then reconciled with what the server says.
 */
/**
 * Opens an earlier sitting to finish it off, in the order it froze.
 *
 * Its words come from the server rather than being recomputed, because
 * the whole point of a frozen queue is that it still says what that day
 * actually held — the study set may have moved on since.
 */
export async function resumeSession(dayNumber: number): Promise<boolean> {
  try {
    const r = await api(`/api/sessions/${dayNumber}/words`)
    if (!r.ok) return false
    const rows = (await r.json()) as {
      word: string
      grade: 'miss' | 'hard' | 'good' | 'easy' | null
    }[]
    if (!rows.length) return false
    fetched = {
      ...fetched,
      resumed: {
        dayNumber,
        planned: rows.length,
        queue: rows.map((r) => ({ word: r.word, grade: r.grade })),
      },
    }
    publish()
    return true
  } catch {
    return false
  }
}

/**
 * Gives an earlier sitting the queue it never saved, then opens it.
 *
 * A sitting with no frozen words never really started — the words it meant
 * to show were not recorded anywhere — so there is nothing to resume. It is
 * handed the next words the learner has not met and becomes a real sitting,
 * which is what it was always supposed to be.
 */
export async function startPastSession(
  dayNumber: number,
  collection: string,
  tier: number | null,
  words: string[],
): Promise<boolean> {
  try {
    const r = await api('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection, tier, words, day: dayNumber }),
    })
    if (!r.ok) return false
    putSession((await r.json()) as Session)
    return resumeSession(dayNumber)
  } catch {
    return false
  }
}

/** Leaves the earlier sitting and goes back to the day in hand. */
export function leaveResumed() {
  fetched = { ...fetched, resumed: null }
  publish()
}

export async function submitGrade(
  word: Word,
  grade: 'miss' | 'hard' | 'good' | 'easy',
  tier: number | null,
  /** the earlier sitting this belongs to, when one is being finished off */
  day?: number,
): Promise<void> {
  const optimistic = nextMastery(word.mastery, grade)
  applyMastery(word.id, optimistic)

  /* a word the server has never seen cannot be graded against it; the
     local move is all there is to record */
  if (isLocalWord(word)) return

  try {
    const r = await api('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      /* the sitting belongs to the journey, not to the word's collection —
         a word you added is graded inside whatever journey you are on */
      body: JSON.stringify({
        word: word.id,
        grade,
        tier,
        collection: fetched.journey?.collection,
        day,
      }),
    })
    if (!r.ok) return
    const { mastery, session } = (await r.json()) as { mastery: number; session: Session }
    applyMastery(word.id, mastery as Mastery)
    putSession(session)
    /* remember what was said, so stepping back shows it — in whichever
       queue the word was answered in */
    const mark = (q: QueueEntry) => (q.word === word.id ? { ...q, grade } : q)
    fetched = {
      ...fetched,
      queue: fetched.queue.map(mark),
      resumed: fetched.resumed ? { ...fetched.resumed, queue: fetched.resumed.queue.map(mark) } : null,
    }
    publish()
  } catch {
    /* the optimistic move stands; the next bootstrap corrects it */
  }
}

function applyMastery(wordId: string, mastery: Mastery) {
  const patch = (list: Word[]) =>
    list.map((w) => (w.id === wordId ? { ...w, mastery } : w))
  fetched = { ...fetched, words: patch(fetched.words) }
  added = patch(added)
  publish()
}

function remember(guest: RememberedGuest | null) {
  writeRemembered(guest)
  fetched = { ...fetched, remembered: guest }
  publish()
}

export type AuthResult = { ok: true } | { ok: false; reason: string }

/** One tap: the server mints a guest account and signs it in. Nothing to
    fill in and nothing to verify, but it is a real account. */
export const continueAsGuest = () => auth('guest', {})

/** Sign back in as the guest this browser remembers. */
export async function resumeGuest(): Promise<AuthResult> {
  const guest = fetched.remembered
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
    setAccount(account)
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
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
  added = []
  /* drop the words too: their mastery belonged to whoever just left */
  fetched = {
    ...EMPTY,
    collections: fetched.collections,
    loaded: fetched.loaded,
    remembered: fetched.remembered,
  }
  publish()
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

export async function startQuiz(dayNumber: number): Promise<Quiz | { error: string }> {
  try {
    const r = await api(`/api/quiz/${dayNumber}`, { method: 'POST' })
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

/**
 * Adds a word to your own reading list.
 *
 * The server owns it now: it creates your collection on first use, gives
 * the word a real id, and it then takes part in sittings, grading and — in
 * time — quizzes like any other. If the request fails the word is still
 * added locally so the flow is not a dead end, but it is marked as local
 * and cannot be graded against the server.
 */
export async function addWord(draft: Draft): Promise<AddResult> {
  const word = draft.word.trim().toLowerCase()
  if (!word) return { ok: false, reason: 'Type a word first.' }
  if (!/^[a-z][a-z' -]*$/.test(word)) return { ok: false, reason: 'Letters only, please.' }
  if (snapshot.words.some((w) => w.word === word)) {
    return { ok: false, reason: `${word} is already here.` }
  }

  try {
    const r = await api('/api/words', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        word,
        pos: draft.pos,
        gloss: draft.gloss,
        example: draft.example,
        ipa: draft.ipa,
        audio: draft.audio,
      }),
    })
    if (r.ok) {
      const saved = (await r.json()) as Word
      fetched = { ...fetched, words: [...fetched.words, saved] }
      /* the collection may have just been created, so pick it up */
      await reload()
      publish()
      return { ok: true, word: saved }
    }
    const said = await r
      .json()
      .then((b: { message?: unknown }) => (typeof b.message === 'string' ? b.message : null))
      .catch(() => null)
    if (r.status === 409) return { ok: false, reason: said ?? `${word} is already here.` }
    if (r.status === 400) return { ok: false, reason: said ?? 'That is not a word.' }
    /* anything else: fall through to keeping it locally */
  } catch {
    /* offline; keep it locally so the flow is never a dead end */
  }

  const entry: Word = {
    id: `${LOCAL_ID_PREFIX}${word}`,
    word,
    collection: ownCollection()?.id ?? '',
    rank: 0,
    tier: 0,
    pos: draft.pos?.trim() ?? '',
    gloss: draft.gloss?.trim() ?? '',
    example: draft.example?.trim() ?? '',
    sources: [],
    mastery: 0,
    ipa: draft.ipa?.trim() ?? '',
    senses: [],
    morphs: [],
    origin: '',
    family: [],
    hasEtymology: false,
    audio: draft.audio?.trim() ?? '',
  }
  added = [...added, entry]
  publish()
  return { ok: true, word: entry }
}

export function removeWord(word: string) {
  added = added.filter((w) => w.word !== word)
  publish()
}

/** Words that are yours rather than from a shared list. */
export const isAdded = (word: Word | string) => {
  if (typeof word !== 'string') return word.collection === ownCollection()?.id || isLocalWord(word)
  return added.some((w) => w.word === word)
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

/* ---------- filling the store from the API ----------
   One call for the library, one to restore a session the cookie already
   proves. Both are best effort: a server that is down leaves the app on
   its empty state and the guest route still works. */

type Bootstrap = {
  collections: Collection[]
  words: Word[]
  roots: Root[]
  misses: Miss[]
  journey: Journey | null
  sessions: Session[]
  queue: QueueEntry[]
  served: string[]
}

/** Fetch the library (and the signed-in account, if the cookie is still good). */
export async function load(): Promise<void> {
  const [library, account] = await Promise.all([
    api('/api/bootstrap')
      .then((r) => (r.ok ? (r.json() as Promise<Bootstrap>) : null))
      .catch(() => null),
    api('/api/auth/me')
      .then((r) => (r.ok ? (r.json() as Promise<Account | null>) : null))
      .catch(() => null),
  ])

  hydrate({
    ...(library ?? {}),
    /* keep whoever is already signed in — a guest has no server session */
    ...(account ? { account } : {}),
  })
}

/** Re-fetch after signing in or out, so mastery reflects who is asking. */
export async function reload(): Promise<void> {
  const library = await api('/api/bootstrap')
    .then((r) => (r.ok ? (r.json() as Promise<Bootstrap>) : null))
    .catch(() => null)
  if (library) hydrate(library)
}
