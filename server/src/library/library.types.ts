import type { MemoryDto, SessionDto } from '../study/study.types.js';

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
  /** what this learner remembers of it */
  memory: MemoryDto;
  /** the learner's own hook for it, empty if they have not written one */
  note: string;
  /** the last sentence they wrote with it, empty if none */
  mine: string;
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

/** What the learner has committed to: which list, how much a day, and how
    far in they are. Null when they have not started one. */
export type JourneyDto = {
  collection: string;
  daily: number;
  /** ISO date; day 1 of this journey */
  startedAt: string;
  /** the day of the exam as YYYY-MM-DD, or null if none is booked */
  examOn: string | null;
};

export type BootstrapDto = {
  collections: CollectionDto[];
  words: WordDto[];
  journey: JourneyDto | null;
  /** every sitting behind you, newest first; the first is today's if there is one */
  sessions: SessionDto[];
};
