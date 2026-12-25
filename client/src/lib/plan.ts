import { constellationOf } from '@/lib/constellations'
import { isDue, recallAt } from '@/lib/memory'
import { type Word, dateFrom, findIn } from '@/lib/words'

/* ============================================================
   What to do with the minutes somebody has.

   The learner says how long they have got. Everything else, meaning which
   words, how many of them new and in what order, is worked out here.
   ============================================================ */

/** Seconds each kind of card takes, for turning minutes into cards. A new
    word is met and then recalled a few cards later, and counts for both. */
const SECONDS = { recall: 10, use: 24, meet: 34 } as const

/** Past this, a sitting is mostly tomorrow's forgetting. */
const MOST_NEW = 20

/** New words stop this many days before the exam, to leave time to settle. */
const SETTLE_DAYS = 7

const DAY_MS = 86_400_000

export type Step = {
  id: string
  /** meet: a new word, guessed from its sentence. recall: the word alone.
      use: a sentence with a hole in it. */
  kind: 'meet' | 'recall' | 'use'
  /** came round again inside this sitting after being missed or just met */
  again?: number
}

export type Plan = { steps: Step[]; due: number; fresh: number; ahead: number }

/** The words a journey draws on: its collection, and whatever you added. */
export const studySet = (words: Word[], collection: string, own: string | null) =>
  words.filter((w) => w.collection === collection || w.collection === own)

export const dueNow = (words: Word[], now: number) =>
  words
    .filter((w) => isDue(w.memory, now))
    /* the ones closest to being lost go first */
    .sort((a, b) => (recallAt(a.memory, now) ?? 1) - (recallAt(b.memory, now) ?? 1))

/** Your own words first, because you went looking for them. Then the list
    in its order of importance, and anything it left unranked at the end. */
const importance = (w: Word) =>
  constellationOf(w.word) === null ? 0 : w.rank === 0 ? Infinity : w.rank

export const byImportance = (words: Word[]) =>
  [...words].sort((a, b) => {
    const x = importance(a)
    const y = importance(b)
    return x === y ? 0 : x - y
  })

export const unmet = (words: Word[]) => byImportance(words.filter((w) => w.memory.reps === 0))

/** Older words are asked for in a sentence every other time they come up,
    because that is the way the exam asks. */
const askedInUse = (w: Word) =>
  w.memory.reps >= 2 && w.memory.reps % 2 === 0 && findIn(w.example, w.word) !== null

/** The next new words, in order of importance, without putting two from the
    same constellation side by side: near-synonyms learned together blur. */
function nextNew(words: Word[], count: number): Word[] {
  const waiting = unmet(words)
  const out: Word[] = []
  while (out.length < count && waiting.length) {
    const last = out.length ? constellationOf(out[out.length - 1].word)?.id : undefined
    const i = waiting.findIndex((w) => last === undefined || constellationOf(w.word)?.id !== last)
    out.push(...waiting.splice(Math.max(0, i), 1))
  }
  return out
}

export function planFor(words: Word[], minutes: number, now: number): Plan {
  let left = minutes * 60
  const waiting = dueNow(words, now)
  const anyNew = words.some((w) => w.memory.reps === 0)

  /* What is fading comes first, but never takes the whole sitting while
     there is something new to meet. */
  const forDue = anyNew ? left * 0.7 : left
  const reviews: Step[] = []
  let spent = 0
  const takeDue = (limit: number) => {
    while (waiting.length) {
      const w = waiting[0]
      const kind = askedInUse(w) ? 'use' : 'recall'
      if (spent + SECONDS[kind] > limit) return
      spent += SECONDS[kind]
      reviews.push({ id: w.id, kind })
      waiting.shift()
    }
  }
  takeDue(forDue)

  const room = Math.floor((left - spent) / (SECONDS.meet + SECONDS.recall))
  const fresh = nextNew(words, Math.min(MOST_NEW, Math.max(reviews.length ? 0 : 1, room)))
  left -= fresh.length * (SECONDS.meet + SECONDS.recall)
  takeDue(left)

  /* Nothing fading and nothing new: go over what will fade soonest. */
  const ahead: Step[] =
    reviews.length || fresh.length
      ? []
      : words
          .filter((w) => w.memory.due !== null)
          .sort((a, b) => Date.parse(a.memory.due!) - Date.parse(b.memory.due!))
          .slice(0, Math.max(1, Math.floor(left / SECONDS.recall)))
          .map((w) => ({ id: w.id, kind: 'recall' }))

  return {
    steps: ahead.length ? ahead : interleave(reviews, fresh.map((w) => w.id)),
    due: reviews.length,
    fresh: fresh.length,
    ahead: ahead.length,
  }
}

/** Spreads the new words through the reviews. Each is asked for a few
    cards after it is met, which is the flow's job, not this list's. */
function interleave(reviews: Step[], fresh: string[]): Step[] {
  const out: Step[] = []
  const every = fresh.length ? reviews.length / fresh.length : 0
  let taken = 0
  fresh.forEach((id, i) => {
    const upTo = Math.round(every * (i + 1))
    out.push(...reviews.slice(taken, upTo), { id, kind: 'meet' })
    taken = upTo
  })
  return [...out, ...reviews.slice(taken)]
}

/** How far on a missed or newly met word comes back round. */
export const COMES_BACK_AFTER = 4

/* ---------- the pace ---------- */

export type Pace = {
  unmet: number
  /** new words a day that gets through the list in time */
  perDay: number
  /** the minutes today would take to stay on that pace */
  minutes: number
  /** when the last new word would be met, at that pace */
  metBy: Date
  /** whole days to the exam; null with no date */
  daysLeft: number | null
}

export const daysUntil = (day: string, now: number) =>
  Math.round((dateFrom(day).getTime() - new Date(now).setHours(0, 0, 0, 0)) / DAY_MS)

export function paceFor(
  words: Word[],
  daily: number,
  examOn: string | null,
  metToday: number,
  now: number,
): Pace {
  const waiting = words.filter((w) => w.memory.reps === 0).length
  const daysLeft = examOn === null ? null : daysUntil(examOn, now)
  const perDay =
    daysLeft !== null && daysLeft > 0
      ? Math.ceil((waiting + metToday) / Math.max(1, daysLeft - SETTLE_DAYS))
      : daily
  const today = Math.max(0, Math.min(perDay - metToday, waiting))
  const reviews = dueNow(words, now).reduce(
    (n, w) => n + SECONDS[askedInUse(w) ? 'use' : 'recall'],
    0,
  )
  return {
    unmet: waiting,
    perDay,
    minutes: Math.ceil((reviews + today * (SECONDS.meet + SECONDS.recall)) / 60),
    metBy: new Date(now + Math.ceil(waiting / Math.max(1, perDay)) * DAY_MS),
    daysLeft,
  }
}

/* ---------- questions made on the spot ---------- */

/** Small, stable and good enough to pick a different wrong answer per word. */
export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Words that could stand in the same place but are about something else:
    the same part of speech, each from a different constellation. */
export function decoysFor(word: Word, words: Word[], count: number, salt: string): Word[] {
  const home = constellationOf(word.word)?.id ?? null
  const pos = word.pos.split('/')[0]
  const pool = words
    .filter((w) => w.id !== word.id && w.gloss && w.pos.split('/')[0] === pos)
    .sort((a, b) => hash(a.word + word.word + salt) - hash(b.word + word.word + salt))
  const out: Word[] = []
  const used = new Set<number | null>([home])
  for (const w of pool) {
    if (out.length === count) break
    const c = constellationOf(w.word)?.id ?? null
    if (used.has(c)) continue
    used.add(c)
    out.push(w)
  }
  return out
}

/** The answer among its decoys, in an order that does not give it away. */
export const mixed = <T>(list: T[], key: (item: T) => string, salt: string): T[] =>
  [...list].sort((a, b) => hash(key(a) + salt) - hash(key(b) + salt))
