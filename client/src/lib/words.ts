/* ============================================================
   The vocabulary of the app: what a word is, and every question we ask
   about a list of them.

   No data lives here. Every query takes the list it should work on, so
   the same functions serve whatever the API returns and whatever the
   learner adds locally. store.ts is what holds the list.
   ============================================================ */

export type Hue = 'woad' | 'verdigris' | 'moss' | 'orpiment' | 'madder' | 'logwood'

/** 0 unseen, 1 learning, 2 familiar, 3 mastered */
export type Mastery = 0 | 1 | 2 | 3

/** 1 is "learn first", 5 is "complete your arsenal". 0 means the list the
    word came from does not rank its words. */
export type Tier = 0 | 1 | 2 | 3 | 4 | 5

/** Which published list vouches for this word. */
export type Source = 'B' | 'G' | 'M' | 'K' | 'BL'

export const SOURCE_NAME: Record<Source, string> = {
  B: "Barron's 333",
  G: 'GregMat 1–30',
  M: 'Magoosh 1000',
  K: 'Kaplan 52',
  BL: 'BrightLink 600',
}

/** A list you can start a journey with. Words belong to exactly one. */
export type Collection = {
  id: string
  name: string
  hue: Hue
  /** words a day this collection serves once it is the active one */
  daily: number
  blurb: string
  /** true for your own reading list, false for a shared one */
  own: boolean
}

export type Morph = { m: string; g: string }

export type Word = {
  /** the server's id, needed to record a grade against it */
  id: string
  word: string
  collection: string
  /** position in the collection's own importance order; 0 if unranked */
  rank: number
  tier: Tier
  pos: string
  /** the list's one-line definition */
  gloss: string
  example: string
  sources: Source[]
  mastery: Mastery
  ipa: string
  /** the fuller written-up senses, where somebody has written them */
  senses: string[]
  morphs: Morph[]
  origin: string
  family: string[]
  /** has an origin note worth showing. Not every word has a root split —
      a Germanic word like `bolster` has a story but no morphemes — so the
      card tests this for the section and `morphs.length` for the braces. */
  hasEtymology: boolean
  /** the recording the dictionary has, where there is one */
  audio: string
}

export type Root = { root: string; gloss: string; have: number; total: number; hue: Hue }
export type Miss = { word: string; note: string; ago: string }

/* ---------- the two scales ----------
   Tier says how much a word matters and carries hue. Mastery says how much
   attention it wants tonight and carries size and weight. They are
   deliberately different channels so the wall can show both at once. */

export const TIERS = [
  { tier: 0, hue: 'logwood', name: 'Unranked', note: 'From your own reading' },
  { tier: 1, hue: 'woad', name: 'Learn first', note: 'In nearly every exam' },
  { tier: 2, hue: 'verdigris', name: 'Learn next', note: 'Essential for 155+' },
  { tier: 3, hue: 'moss', name: 'Core', note: 'Needed for 160+' },
  { tier: 4, hue: 'orpiment', name: 'Strengthen', note: 'Supporting vocabulary' },
  { tier: 5, hue: 'madder', name: 'Complete', note: 'For 165+' },
] as const

export const LEVELS = [
  { name: 'Unseen', size: 19, weight: 300, hued: false },
  { name: 'Learning', size: 30, weight: 560, hued: true },
  { name: 'Familiar', size: 21, weight: 400, hued: true },
  { name: 'Mastered', size: 15, weight: 620, hued: true },
] as const

/** The daily rates a learner can pick from on a Home card. */
export const DAILY_RATES = [12, 24, 40] as const

export const DEFAULT_DAILY = 24

/* ---------- one word ---------- */

export const hueOf = (w: Word): Hue => TIERS[w.tier].hue

export const collectionOf = (collections: Collection[], w: Word) =>
  collections.find((c) => c.id === w.collection)

/** The definition to show: the written-up senses where somebody has
    written them, otherwise the list's own gloss. */
export const sensesOf = (w: Word): string[] =>
  w.senses.length ? w.senses : w.gloss ? [w.gloss] : []

const POS_LONG: Record<string, string> = { adj: 'adjective', verb: 'verb', noun: 'noun' }
export const posOf = (w: Word) =>
  w.pos.split('/').map((p) => POS_LONG[p] ?? p).join(' or ')

/* ---------- a list of words ---------- */

/**
 * The words a query works over.
 *
 * Takes one collection or several, because a journey's study set is the
 * collection you are on **plus your own words** — a word you added from
 * your reading should be practised alongside the curated list, not
 * stranded in a collection you never start.
 */
export const wordsIn = (words: Word[], collection: string | string[]) => {
  const ids = new Set(Array.isArray(collection) ? collection : [collection])
  return words.filter((w) => ids.has(w.collection))
}

/** Anything not yet mastered, in the collection's own importance order.
    Words you added yourself have no rank, so they sort to the front —
    which is right: you added them because you wanted them. */
export const dueIn = (words: Word[], collection: string | string[], tier: Tier | null = null) =>
  wordsIn(words, collection)
    .filter((w) => w.mastery < 3 && (tier === null || w.tier === tier))
    .sort((a, b) => a.rank - b.rank)

/**
 * The study set in the fixed order a journey walks it.
 *
 * Deliberately unfiltered by mastery. This is the line the day slices are
 * cut from, so it has to mean the same thing tomorrow as it did today —
 * a list that shortens as words are learned would shift every later day's
 * words out from under it.
 */
export const orderedIn = (
  words: Word[],
  collection: string | string[],
  tier: Tier | null = null,
) =>
  wordsIn(words, collection)
    .filter((w) => tier === null || w.tier === tier)
    .sort((a, b) => a.rank - b.rank)

/**
 * The next `size` words this learner has not been served yet.
 *
 * A journey moves forward whether or not a day was finished. Taking the
 * day's words off the top of the *due* list instead — which is what this
 * used to do — means a word you did not master stays at the head of the
 * list and every later day starts from the beginning again. Eighteen of
 * forty done on day one left day four still serving word one.
 *
 * Where the journey has got to is decided by what was actually handed
 * out, not by arithmetic on the day number. Multiplying breaks three
 * ways, and all three happen: the daily rate can change, so three days at
 * forty then one at twenty-four would send day four back to word 73; a
 * sitting may have frozen a queue that was not a contiguous slice; and a
 * day can pass with no sitting at all. What has been served is a fact.
 *
 * Words left unanswered in an earlier sitting count as served — they are
 * not lost, they belong to that sitting and are reached from Today, not
 * by blocking the words that come after them.
 */
export const dayWords = (
  words: Word[],
  collection: string | string[],
  tier: Tier | null = null,
  size: number = DEFAULT_DAILY,
  served: ReadonlySet<string> = new Set(),
) => orderedIn(words, collection, tier).filter((w) => !served.has(w.id)).slice(0, size)

/** How many days the study set takes at this rate. */
export const daysIn = (
  words: Word[],
  collection: string | string[],
  tier: Tier | null = null,
  size: number = DEFAULT_DAILY,
) => Math.ceil(orderedIn(words, collection, tier).length / size)

/**
 * The wall: the words of the day in hand, and nothing else.
 *
 * It used to be everything ever started plus today's queue, which meant
 * day one's words were still on the wall on day five — the screen stopped
 * being about the day it was headed with. What you have learned already is
 * the progress bar's job, not this one's.
 */
export const carrying = (
  words: Word[],
  collection: string | string[],
  tier: Tier | null = null,
  size?: number,
  served: ReadonlySet<string> = new Set(),
) => dayWords(words, collection, tier, size, served)

export const countAtLevel = (
  words: Word[],
  level: number,
  collection: string | string[],
  tier: Tier | null = null,
  size?: number,
  served: ReadonlySet<string> = new Set(),
) => carrying(words, collection, tier, size, served).filter((w) => w.mastery === level).length

export const findWord = (words: Word[], word: string) =>
  words.find((w) => w.word.toLowerCase() === word.toLowerCase())

/** Which tiers a collection actually contains, for the filter strip. */
export const tiersIn = (words: Word[], collection: string | string[]) =>
  TIERS.filter((t) => wordsIn(words, collection).some((w) => w.tier === t.tier))

/** What a collection is made of, by tier — the stripe on a Home card. */
export const tierMixIn = (words: Word[], collection: string | string[]) =>
  TIERS.map((t) => ({
    ...t,
    count: wordsIn(words, collection).filter((w) => w.tier === t.tier).length,
  })).filter((t) => t.count > 0)

/* ---------- standings ---------- */

export type Progress = {
  total: number
  mastered: number
  started: number
  unseen: number
  due: number
  /** 0-100, counting a familiar word as two thirds of a mastered one */
  pct: number
  /** days left at `perDay` words a day */
  days: number
}

export const progressOf = (all: Word[], perDay: number): Progress => {
  const mastered = all.filter((w) => w.mastery === 3).length
  const credit = all.reduce((n, w) => n + w.mastery / 3, 0)
  const due = all.length - mastered
  return {
    total: all.length,
    mastered,
    started: all.filter((w) => w.mastery > 0 && w.mastery < 3).length,
    unseen: all.filter((w) => w.mastery === 0).length,
    due,
    pct: all.length ? Math.round((credit / all.length) * 100) : 0,
    days: perDay > 0 ? Math.ceil(due / perDay) : 0,
  }
}

export const progressIn = (words: Word[], collection: string, size = DEFAULT_DAILY): Progress =>
  progressOf(wordsIn(words, collection), size)

/* ---------- the calendar ----------
   The day number counts the journey, not the app: day 1 is the day you
   started the collection you are on. */

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Whole days since the journey began, counting the first day as 1. */
export const dayOf = (startedAt: Date, now: Date = new Date()) =>
  Math.floor((midnight(now) - midnight(startedAt)) / 86_400_000) + 1

export const dateLine = (now: Date = new Date()) =>
  now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** YYYY-MM-DD in the learner's own timezone. A sitting belongs to the day
    they lived through, which is not always the server's UTC one. */
/** A sitting's date, short: "28 Aug". Stored as a plain ISO day, so it is
    read back in UTC — parsing it locally would shift it by a timezone. */
export const dateLabel = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}

export const localDay = (now: Date = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** How a grade moves a word along; mirrors the server so the wall can
    update without waiting for the round trip. */
export const nextMastery = (current: Mastery, grade: 'miss' | 'hard' | 'good' | 'easy'): Mastery => {
  switch (grade) {
    case 'miss':
      return 1
    case 'hard':
      return Math.max(1, current) as Mastery
    case 'good':
      return Math.min(3, current + 1) as Mastery
    case 'easy':
      return Math.min(3, current + 2) as Mastery
  }
}

/** ~27 seconds a word, which is what the drill actually takes. */
export const minutesFor = (words: number) => Math.max(1, Math.round(words * 0.45))
