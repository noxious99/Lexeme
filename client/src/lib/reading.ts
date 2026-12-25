import type { Word } from '@/lib/words'

/* Finding the words of a list inside ordinary prose, where they turn up
   bent into other shapes: assuaged, vacillating, garrulously. */

export type Token = { text: string; word: Word | null; isWord: boolean }

const VOWEL = /[aeiou]/

/** The dictionary forms a printed word might be a form of, likeliest first. */
function basesOf(form: string): string[] {
  const out = [form]
  const add = (stem: string) => {
    if (stem.length < 3) return
    out.push(stem, `${stem}e`)
    if (stem.endsWith('i')) out.push(`${stem.slice(0, -1)}y`)
    /* flagged, flagging */
    if (stem.at(-1) === stem.at(-2) && !VOWEL.test(stem.at(-1)!)) out.push(stem.slice(0, -1))
  }
  if (/ies$/.test(form)) out.push(`${form.slice(0, -3)}y`)
  for (const end of ['s', 'es', 'ed', 'd', 'ing', 'ly', 'ness', "'s"])
    if (form.endsWith(end)) add(form.slice(0, -end.length))
  if (form.endsWith('ation')) out.push(`${form.slice(0, -3)}e`)
  if (form.endsWith('ily')) out.push(`${form.slice(0, -3)}y`)
  return out
}

/** Splits a passage into words and what lies between them. */
export function readThrough(text: string, words: Word[]): Token[] {
  const byName = new Map(words.map((w) => [w.word, w]))
  return (text.match(/[A-Za-z][A-Za-z'’-]*|[^A-Za-z]+/g) ?? []).map((t) => {
    if (!/^[A-Za-z]/.test(t)) return { text: t, word: null, isWord: false }
    const form = t.toLowerCase().replace(/’/g, "'")
    const base = basesOf(form).find((b) => byName.has(b))
    return { text: t, word: base ? byName.get(base)! : null, isWord: true }
  })
}

/** The sentence around a token: where the learner met the word. */
export function sentenceAround(tokens: Token[], index: number): string {
  const ends = (t: Token) => !t.isWord && /[.!?]["'”’)]*\s|\n/.test(t.text)
  let from = index
  while (from > 0 && !ends(tokens[from - 1])) from--
  let to = index
  while (to < tokens.length - 1 && !ends(tokens[to])) to++
  const text = tokens
    .slice(from, to + 1)
    .map((t) => t.text)
    .join('')
    .trim()
  return text.length <= 400 ? text : ''
}
