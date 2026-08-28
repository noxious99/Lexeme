import 'dotenv/config'

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { PrismaPg } from '@prisma/adapter-pg'

import { PrismaClient } from '../src/generated/prisma/client.js'

/**
 * Dumps the next N words that have no questions yet, in the order a learner
 * meets them, with everything needed to write against: the gloss, the part of
 * speech, the family, and a slice of the collection to draw distractors from.
 *
 *   npx tsx prisma/questions-todo.ts 24
 *
 * Writing questions from memory is how you end up defining a word slightly
 * wrong; this puts the stored sense in front of you instead.
 */

const here = dirname(fileURLToPath(import.meta.url))
const take = Number(process.argv[2] ?? 24)

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_DB_URI ?? process.env.DB_URI }),
})

const words = await prisma.word.findMany({
  where: { collection: { type: 'SYSTEM' }, questions: { none: {} } },
  orderBy: { rank: 'asc' },
  take,
  select: { word: true, rank: true, pos: true, gloss: true, senses: true, family: true },
})

const lines = ['rank|word|pos|gloss|senses|family']
for (const w of words) {
  lines.push(
    [
      w.rank ?? '',
      w.word,
      w.pos ?? '',
      (w.gloss ?? '').replace(/\|/g, '/'),
      w.senses.join(' / ').replace(/\|/g, '/'),
      w.family.join(' '),
    ].join('|'),
  )
}

const out = join(here, 'questions', '_todo.csv')
writeFileSync(out, lines.join('\n') + '\n', 'utf8')

const left = await prisma.word.count({
  where: { collection: { type: 'SYSTEM' }, questions: { none: {} } },
})
console.log(`${words.length} words written to ${out}`)
console.log(`${left} words still have no questions`)
await prisma.$disconnect()
