import type { Grade } from './study.types.js';

/* ============================================================
   How a word is remembered, and when it should come back.

   This is FSRS-5 with its published default weights. Two numbers describe
   a word in one learner's head:

     stability   days until the chance of recalling it falls to 90%
     difficulty  1 to 10, how stubborn this word is for this learner

   Everything else follows from those and the time since the last review.
   `client/src/lib/memory.ts` mirrors this file so the interface can show
   what a grade will do before it is given. Change both or neither.
   ============================================================ */

const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
  1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81;
const DAY_MS = 86_400_000;

/** Nobody needs to be told to come back in eleven years. */
const MAX_STABILITY = 365;
const MIN_STABILITY = 0.1;

const RATING: Record<Grade, 1 | 2 | 3 | 4> = { miss: 1, hard: 2, good: 3, easy: 4 };

export type Memory = { stability: number; difficulty: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The chance of recalling the word `days` after its last review. */
export function retrievability(stability: number, days: number): number {
  return Math.pow(1 + (FACTOR * Math.max(0, days)) / stability, DECAY);
}

const firstDifficulty = (rating: number) =>
  clamp(W[4] - Math.exp(W[5] * (rating - 1)) + 1, 1, 10);

/** What one review does to a word. `before` is null the first time. */
export function review(before: Memory | null, days: number, grade: Grade): Memory {
  const g = RATING[grade];
  if (!before) return { stability: W[g - 1], difficulty: firstDifficulty(g) };

  const { stability: s, difficulty: d } = before;
  const eased = d - W[6] * (g - 3) * ((10 - d) / 9);
  const difficulty = clamp(W[7] * firstDifficulty(4) + (1 - W[7]) * eased, 1, 10);

  let stability: number;
  if (days < 1) {
    /* seen again the same day: a small nudge, not a second full review */
    stability = s * Math.exp(W[17] * (g - 3 + W[18]));
  } else {
    const r = retrievability(s, days);
    stability =
      g === 1
        ? Math.min(
            s,
            W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)),
          )
        : s *
          (1 +
            Math.exp(W[8]) *
              (11 - d) *
              Math.pow(s, -W[9]) *
              (Math.exp(W[10] * (1 - r)) - 1) *
              (g === 2 ? W[15] : 1) *
              (g === 4 ? W[16] : 1));
  }
  return { stability: clamp(stability, MIN_STABILITY, MAX_STABILITY), difficulty };
}

export const daysBetween = (from: Date, to: Date) =>
  Math.max(0, (to.getTime() - from.getTime()) / DAY_MS);

/** Due when the chance of recall reaches 90%, which is what stability means. */
export const dueAfter = (from: Date, stability: number) =>
  new Date(from.getTime() + stability * DAY_MS);

/** The four levels the rest of the app counts in, read off the memory
    rather than kept beside it, so the two can never disagree. */
export function masteryOf(stability: number | null): 0 | 1 | 2 | 3 {
  if (stability === null) return 0;
  if (stability < 3) return 1;
  return stability < 21 ? 2 : 3;
}
