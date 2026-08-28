import 'dotenv/config'

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { PrismaPg } from '@prisma/adapter-pg'

import { PrismaClient } from '../src/generated/prisma/client.js'

/**
 * Loads hand-written questions from prisma/questions/*.csv into the pool.
 *
 * One row per question, pipe-delimited so that commas and full stops in the
 * sentence need no quoting:
 *
 *   word|kind|stem|options
 *
 * where `options` is a semicolon-separated list of `text^why`, and a leading
 * `*` marks a correct one:
 *
 *   abate|C|The rain will ___ by dawn.|*abate^to subside;wax^to grow;...
 *
 * COMPLETION (C) takes four options with one correct; EQUIVALENCE (E) takes
 * six with two. The same checks the generated questions face are applied
 * here, because a hand-written item can be malformed just as easily — and a
 * bad item is worse than a missing one, since the learner is then marked
 * wrong for being right.
 *
 * Idempotent by stem: re-running adds only what is not already there, so a
 * file can be extended and reloaded without making duplicates.
 */

type Draft = {
  line: number
  word: string
  kind: 'COMPLETION' | 'EQUIVALENCE'
  stem: string
  options: { text: string; correct: boolean; why: string }[]
}

const here = dirname(fileURLToPath(import.meta.url))
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_DB_URI ?? process.env.DB_URI }),
})

function parse(text: string): { drafts: Draft[]; bad: string[] } {
  const drafts: Draft[] = []
  const bad: string[] = []

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith('word|')) return

    const [word, kind, stem, options] = line.split('|')
    if (!word || !kind || !stem || !options) {
      bad.push(`line ${i + 1}: expected four pipe-separated fields`)
      return
    }
    drafts.push({
      line: i + 1,
      word: word.trim(),
      kind: kind.trim().toUpperCase().startsWith('E') ? 'EQUIVALENCE' : 'COMPLETION',
      stem: stem.trim(),
      options: options.split(';').map((chunk) => {
        const [text, why = ''] = chunk.split('^')
        const correct = text.trim().startsWith('*')
        return { text: text.trim().replace(/^\*/, '').trim(), correct, why: why.trim() }
      }),
    })
  })

  return { drafts, bad }
}

function problems(q: Draft): string[] {
  const out: string[] = []
  if (!q.stem.includes('___')) out.push('stem has no blank')

  const size = q.kind === 'EQUIVALENCE' ? 6 : 4
  const wanted = q.kind === 'EQUIVALENCE' ? 2 : 1
  if (q.options.length !== size) out.push(`${q.options.length} options, expected ${size}`)

  const correct = q.options.filter((o) => o.correct)
  if (correct.length !== wanted) out.push(`${correct.length} correct, expected ${wanted}`)

  const texts = q.options.map((o) => o.text.toLowerCase())
  if (texts.some((t) => !t)) out.push('an option has no text')
  if (new Set(texts).size !== texts.length) out.push('duplicate options')
  if (q.options.some((o) => !o.why)) out.push('an option has no explanation')

  /* the item has to test the word it is filed under; inflections are fine */
  const root = q.word.toLowerCase().slice(0, Math.max(4, q.word.length - 3))
  if (!correct.some((o) => o.text.toLowerCase().startsWith(root))) {
    out.push(`answer is "${correct.map((o) => o.text).join(', ')}", not ${q.word}`)
  }

  /* giving the word away in the sentence makes the item free */
  if (q.stem.toLowerCase().includes(root)) out.push('the stem contains the word')

  return out
}

const files = readdirSync(join(here, 'questions'))
  .filter((f) => f.endsWith('.csv') && !f.startsWith('_'))
  .sort()

let added = 0
let skipped = 0
let rejected = 0

for (const file of files) {
  const { drafts, bad } = parse(readFileSync(join(here, 'questions', file), 'utf8'))
  console.log(`\n${file}  (${drafts.length} questions)`)
  for (const b of bad) {
    console.log(`  MALFORMED ${b}`)
    rejected++
  }

  /* group by word so the per-word tally reads the way the pool does */
  const byWord = new Map<string, Draft[]>()
  for (const d of drafts) byWord.set(d.word, [...(byWord.get(d.word) ?? []), d])

  for (const [word, group] of byWord) {
    const row = await prisma.word.findFirst({
      where: { word, collection: { type: 'SYSTEM' } },
      select: { id: true },
    })
    if (!row) {
      console.log(`  ${word.padEnd(14)} not in any shared collection — skipped`)
      continue
    }

    const existing = new Set(
      (
        await prisma.question.findMany({ where: { wordId: row.id }, select: { stem: true } })
      ).map((q) => q.stem.trim()),
    )

    let wrote = 0
    for (const q of group) {
      const faults = problems(q)
      if (faults.length) {
        console.log(`  ${word.padEnd(14)} REJECTED line ${q.line}: ${faults.join('; ')}`)
        rejected++
        continue
      }
      if (existing.has(q.stem)) {
        skipped++
        continue
      }
      await prisma.question.create({
        data: {
          wordId: row.id,
          kind: q.kind,
          stem: q.stem,
          options: {
            create: q.options.map((o, position) => ({
              text: o.text,
              isCorrect: o.correct,
              why: o.why,
              position,
            })),
          },
        },
      })
      existing.add(q.stem)
      wrote++
      added++
    }
    const total = await prisma.question.count({ where: { wordId: row.id } })
    console.log(`  ${word.padEnd(14)} +${wrote}  (pool now ${total})`)
  }
}

console.log(`\nadded ${added}, already present ${skipped}, rejected ${rejected}`)
console.log(
  `pool: ${await prisma.question.count()} questions over ${await prisma.word.count({
    where: { questions: { some: {} } },
  })} words`,
)
await prisma.$disconnect()
