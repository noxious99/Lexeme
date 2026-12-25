import type { Memory } from '@/lib/memory'

/* ============================================================
   The vocabulary of the app: what a word is, and the small questions
   asked about one. No data lives here; store.ts holds the list.
   ============================================================ */

/** Ordered by how soon the word should come back. */
export type Grade = 'miss' | 'hard' | 'good' | 'easy'

/** 0 unseen, 1 learning, 2 familiar, 3 mastered. Read off the memory. */
export type Mastery = 0 | 1 | 2 | 3

export type Collection = {
  id: string
  name: string
  hue: string
  /** new words a day, when there is no exam date to set the pace */
  daily: number
  blurb: string
  /** true for your own reading list, false for a shared one */
  own: boolean
}

export type Morph = { m: string; g: string }

export type Word = {
  id: string
  word: string
  collection: string
  /** place in the collection's order of importance; 0 if unranked */
  rank: number
  /** 1 is in nearly every exam, 5 is for finishing touches, 0 is unranked */
  tier: number
  pos: string
  gloss: string
  example: string
  sources: string[]
  mastery: Mastery
  ipa: string
  /** fuller senses, where somebody has written them */
  senses: string[]
  morphs: Morph[]
  origin: string
  family: string[]
  hasEtymology: boolean
  audio: string
  memory: Memory
  /** the learner's own hook for it */
  note: string
  /** the last sentence they wrote with it */
  mine: string
}

export const TIER_NOTE = [
  'From your own reading',
  'In nearly every exam',
  'Essential for 155 and up',
  'Needed for 160 and up',
  'Supporting vocabulary',
  'For 165 and up',
] as const

/** New words a day until an exam date or the learner says otherwise. */
export const DEFAULT_DAILY = 10

export const LEVELS = ['Not met yet', 'Learning', 'Familiar', 'Holding'] as const

/** The definition to show: the written-up senses if there are any. */
export const sensesOf = (w: Word): string[] =>
  w.senses.length ? w.senses : w.gloss ? [w.gloss] : []

const POS_LONG: Record<string, string> = { adj: 'adjective', adv: 'adverb' }
export const posOf = (w: Word) =>
  w.pos
    .split('/')
    .map((p) => POS_LONG[p] ?? p)
    .join(' or ')

/** "a noun", "an adjective". */
export const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`

/* ---------- a word inside a sentence ---------- */

export type Gap = { before: string; form: string; after: string }

/** Finds the word in its sentence, whatever form it takes there, so it can
    be lit up or taken out. Null when the sentence does not use it. */
export function findIn(sentence: string, word: string): Gap | null {
  const stem = word.slice(0, Math.max(4, word.length - 3))
  let best: { index: number; form: string; shared: number } | null = null
  for (const m of sentence.matchAll(/[a-z][a-z'-]*/gi)) {
    const form = m[0].toLowerCase()
    if (!form.startsWith(stem)) continue
    let shared = 0
    while (shared < word.length && form[shared] === word[shared]) shared++
    if (!best || shared > best.shared) best = { index: m.index, form: m[0], shared }
  }
  if (!best) return null
  return {
    before: sentence.slice(0, best.index),
    form: best.form,
    after: sentence.slice(best.index + best.form.length),
  }
}

/* ---------- dates ---------- */

/** A stored YYYY-MM-DD as local midnight, so it is never a day out. */
export const dateFrom = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const dayString = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const shortDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** How far off something is, the way a person would say it. */
export function inWords(days: number): string {
  if (days < 0.75) return 'later today'
  if (days < 1.5) return 'tomorrow'
  if (days < 14) return `in ${Math.round(days)} days`
  if (days < 60) return `in ${Math.round(days / 7)} weeks`
  if (days < 345) return `in ${Math.round(days / 30.4)} months`
  return 'in a year'
}
