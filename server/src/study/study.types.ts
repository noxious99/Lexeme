/** The four grades, ordered by how soon the word should come back. */
export const GRADES = ['miss', 'hard', 'good', 'easy'] as const;
export type Grade = (typeof GRADES)[number];

/**
 * How a grade moves a word along. Four levels: 0 unseen, 1 learning,
 * 2 familiar, 3 mastered.
 *
 * A miss drops the word back to learning rather than to unseen — you have
 * met it, you just cannot hold it yet, and pretending otherwise would make
 * the wall lie about what you are carrying. `hard` deliberately does not
 * advance: getting there with effort means it is not ready to recede.
 */
export function nextMastery(current: number, grade: Grade): number {
  switch (grade) {
    case 'miss':
      return 1;
    case 'hard':
      return Math.max(1, current);
    case 'good':
      return Math.min(3, current + 1);
    case 'easy':
      return Math.min(3, current + 2);
  }
}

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
  /** how many words the sitting actually froze; can be fewer than planned
      for a sitting that never saved its queue, and is what can be reopened */
  queued?: number;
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

/** One word inside a sitting, as the past-session view reads it. */
export type SessionWordDto = {
  word: string;
  headword: string;
  position: number;
  grade: Grade | null;
  masteryBefore: number | null;
  masteryAfter: number | null;
};

export type GradeResult = {
  /** the word's new standing, so the client can update without refetching */
  mastery: number;
  session: SessionDto;
};

/** Prisma stores the grade as an enum; the wire keeps the lowercase form. */
export const toEnumGrade = (g: Grade) => g.toUpperCase() as 'MISS' | 'HARD' | 'GOOD' | 'EASY';
export const fromEnumGrade = (g: string | null): Grade | null =>
  g ? (g.toLowerCase() as Grade) : null;
