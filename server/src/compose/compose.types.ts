/**
 * The wire shapes for the sentence checker. These mirror `Result` in
 * `client/src/screens/compose.tsx` exactly — the client renders whatever
 * comes back without reshaping it, so this contract is the schema.
 */

/** The three ways a freshly learned word actually goes wrong. */
export const CHECK_IDS = ['sense', 'fit', 'idiom'] as const;
export type CheckId = (typeof CHECK_IDS)[number];

export const VERDICTS = ['holds', 'work'] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Ordered by how soon the word should come back. */
export const GRADES = ['miss', 'hard', 'good', 'easy'] as const;
export type Grade = (typeof GRADES)[number];

export type CheckDto = {
  id: CheckId;
  verdict: Verdict;
  note: string;
};

export type ResultDto = {
  checks: CheckDto[];
  /** A rewrite keeping the learner's subject matter. Empty when nothing needs fixing. */
  stronger: string;
  grade: Grade;
  gradeWhy: string;
};

export type CheckRequest = {
  word: string;
  pos: string;
  senses: string[];
  sentence: string;
};
