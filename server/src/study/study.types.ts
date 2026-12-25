/** The four grades, ordered by how soon the word should come back. */
export const GRADES = ['miss', 'hard', 'good', 'easy'] as const;
export type Grade = (typeof GRADES)[number];

/** Held is got-it or easy; slipped is missed or hard. */
export const isHeld = (grade: Grade) => grade === 'good' || grade === 'easy';

export type SessionDto = {
  /** which day of this journey the sitting is: 1 for the first, then up */
  dayNumber: number;
  /** the date it opened, for labelling only */
  day: string;
  collection: string;
  tier: number | null;
  planned: number;
  position: number;
  reviewed: number;
  held: number;
  slipped: number;
  /** set once the queue has been worked through */
  finished: boolean;
  startedAt: string;
  /** when this sitting stops being the current one, 24h after it opened */
  endsAt: string;
};

/** What one learner remembers of one word, as the client reads it. */
export type MemoryDto = {
  /** days until the chance of recall falls to 90%; null until reviewed */
  stability: number | null;
  difficulty: number | null;
  due: string | null;
  last: string | null;
  reps: number;
  lapses: number;
};

export type GradeResult = {
  word: string;
  /** the word's new standing, so the client can update without refetching */
  mastery: number;
  memory: MemoryDto;
  session: SessionDto;
};

/** Prisma stores the grade as an enum; the wire keeps the lowercase form. */
export const toEnumGrade = (g: Grade) => g.toUpperCase() as 'MISS' | 'HARD' | 'GOOD' | 'EASY';
export const fromEnumGrade = (g: string | null): Grade | null =>
  g ? (g.toLowerCase() as Grade) : null;

export const toMemory = (p: {
  stability: number | null;
  difficulty: number | null;
  dueAt: Date | null;
  lastReviewedAt: Date | null;
  reps: number;
  missCount: number;
}): MemoryDto => ({
  stability: p.stability,
  difficulty: p.difficulty,
  due: p.dueAt?.toISOString() ?? null,
  last: p.lastReviewedAt?.toISOString() ?? null,
  reps: p.reps,
  lapses: p.missCount,
});
