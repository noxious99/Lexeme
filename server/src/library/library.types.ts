import type { SessionDto } from '../study/study.types.js';

/**
 * The wire shapes the client consumes. They mirror `client/src/lib/words.ts`
 * deliberately: the browser gets a ready-to-render list, not a raw row.
 */
export type MorphDto = { m: string; g: string };

export type WordDto = {
  id: string;
  word: string;
  collection: string;
  rank: number;
  tier: number;
  pos: string;
  gloss: string;
  example: string;
  sources: string[];
  mastery: number;
  ipa: string;
  senses: string[];
  morphs: MorphDto[];
  origin: string;
  family: string[];
  hasEtymology: boolean;
  audio: string;
};

export type CollectionDto = {
  id: string;
  name: string;
  hue: string;
  daily: number;
  blurb: string;
  /** true for the caller's own collection, false for a shared one */
  own: boolean;
};

export type MissDto = { word: string; note: string; ago: string };
export type RootDto = {
  root: string;
  gloss: string;
  have: number;
  total: number;
  hue: string;
};

/** What the learner has committed to: which list, how much a day, and how
    far in they are. Null when they have not started one. */
export type JourneyDto = {
  collection: string;
  daily: number;
  /** ISO date; day 1 of this journey */
  startedAt: string;
  position: number;
  /** the tier the session was filtered to, or null for all of them */
  tier: number | null;
};

export type BootstrapDto = {
  collections: CollectionDto[];
  words: WordDto[];
  roots: RootDto[];
  misses: MissDto[];
  journey: JourneyDto | null;
  /** every sitting behind you, newest first; the first is today's if there is one */
  sessions: SessionDto[];
  /** the live sitting's frozen queue in order, with the grade given to
      each so far — what the drill walks, forwards and back */
  queue: { word: string; grade: string | null }[];
  /** every word already handed out in some sitting, so the next day can be
      the next words this learner has not met rather than an arithmetic guess */
  served: string[];
};
