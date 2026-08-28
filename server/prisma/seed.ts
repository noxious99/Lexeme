import 'dotenv/config';

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from '@node-rs/argon2';

import { PrismaClient } from '../src/generated/prisma/client.js';
import type { Prisma, WordSource } from '../src/generated/prisma/client.js';

/**
 * Seed data lives inside the server so seeding never depends on the client
 * package. Regenerate it from a populated database if the schema changes.
 */
const SNAPSHOT = join(
  dirname(fileURLToPath(import.meta.url)),
  'data/seed-data.json',
);

type Snapshot = {
  collection: {
    id: string;
    name: string;
    hue: string | null;
    dailyGoal: number | null;
    blurb: string | null;
  };
  words: {
    word: string;
    rank: number | null;
    tier: number | null;
    pos: string | null;
    gloss: string | null;
    example: string | null;
    sources: WordSource[];
    ipa: string | null;
    senses: string[];
    morphs: Prisma.InputJsonValue | null;
    origin: string | null;
    family: string[];
    audio: string | null;
  }[];
  progress: {
    word: string;
    mastery: number;
    missCount: number;
    note: string | null;
    lastReviewedAt: string | null;
  }[];
};

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DB_URI! }),
});

async function main() {
  const { SEED_USER_EMAIL, SEED_USER_USERNAME, SEED_USER_PASSWORD } = process.env;
  if (!SEED_USER_EMAIL || !SEED_USER_USERNAME || !SEED_USER_PASSWORD) {
    throw new Error(
      'SEED_USER_EMAIL, SEED_USER_USERNAME and SEED_USER_PASSWORD must be set (see .env.example).',
    );
  }

  const data = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Snapshot;

  // ── user ────────────────────────────────────────────────────────────────
  const passwordHash = await hash(SEED_USER_PASSWORD);
  const user = await prisma.user.upsert({
    where: { email: SEED_USER_EMAIL },
    update: { username: SEED_USER_USERNAME, passwordHash },
    create: {
      email: SEED_USER_EMAIL,
      username: SEED_USER_USERNAME,
      passwordHash,
      type: 'MEMBER',
      verified: true,
    },
  });

  // ── collection (fixed id keeps re-runs idempotent) ──────────────────────
  const { id, ...collectionFields } = data.collection;
  const collection = await prisma.collection.upsert({
    where: { id },
    update: collectionFields,
    create: { id, ...collectionFields, type: 'SYSTEM' },
  });

  // ── words ───────────────────────────────────────────────────────────────
  for (const { word, ...fields } of data.words) {
    const values = {
      ...fields,
      morphs: fields.morphs ?? undefined,
      collectionId: collection.id,
      type: 'SYSTEM' as const,
    };
    await prisma.word.upsert({
      // a word is unique within its collection now, not globally
      where: { collectionId_word: { collectionId: collection.id, word } },
      update: values,
      create: { word, ...values },
    });
  }

  // ── per-user progress (only words actually practised) ───────────────────
  const wordIds = new Map(
    (await prisma.word.findMany({ select: { id: true, word: true } })).map(
      (w) => [w.word.toLowerCase(), w.id],
    ),
  );

  for (const p of data.progress) {
    const wordId = wordIds.get(p.word.toLowerCase());
    if (!wordId) continue;
    const values = {
      mastery: p.mastery,
      missCount: p.missCount,
      note: p.note,
      lastReviewedAt: p.lastReviewedAt ? new Date(p.lastReviewedAt) : null,
    };
    await prisma.userWordProgress.upsert({
      where: { userId_wordId: { userId: user.id, wordId } },
      update: values,
      create: { userId: user.id, wordId, ...values },
    });
  }

  console.log(
    `seeded: ${await prisma.user.count()} user(s), ` +
      `${await prisma.collection.count()} collection(s), ` +
      `${await prisma.word.count()} word(s), ` +
      `${await prisma.userWordProgress.count()} progress row(s)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
