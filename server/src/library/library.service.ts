import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { StudyService } from '../study/study.service.js';
import type {
  BootstrapDto,
  CollectionDto,
  JourneyDto,
  MissDto,
  MorphDto,
  WordDto,
} from './library.types.js';

const DEFAULT_DAILY = 24;
const DEFAULT_HUE = 'woad';

/** The collection a learner's own words go into, made on first use. */
const OWN_NAME = 'My reading';
const OWN_HUE = 'moss';
const OWN_BLURB = 'Words you added yourself, from whatever you happened to be reading.';

/** "2h" / "3d" — the compact relative label the Today screen renders. */
function ago(from: Date, now = new Date()): string {
  const mins = Math.max(1, Math.round((now.getTime() - from.getTime()) / 60_000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days}d` : `${Math.round(days / 7)}w`;
}

/** Stored as [{ piece, gloss }]; the client's root split reads { m, g }. */
function toMorphs(value: unknown): MorphDto[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) return [];
    const { piece, gloss } = entry as { piece?: unknown; gloss?: unknown };
    return typeof piece === 'string'
      ? [{ m: piece, g: typeof gloss === 'string' ? gloss : '' }]
      : [];
  });
}

@Injectable()
export class LibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly study: StudyService,
  ) {}

  /**
   * The shared collections, plus the caller's own. Without the owner filter
   * every learner would see every other learner's reading list.
   */
  async collections(userId: string | null): Promise<CollectionDto[]> {
    const rows = await this.prisma.collection.findMany({
      where: { OR: [{ ownerId: null }, ...(userId ? [{ ownerId: userId }] : [])] },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      hue: c.hue ?? DEFAULT_HUE,
      daily: c.dailyGoal ?? DEFAULT_DAILY,
      blurb: c.blurb ?? '',
      own: c.ownerId !== null,
    }));
  }

  /** The caller's own collection, created the first time they add a word. */
  async ownCollection(userId: string) {
    const existing = await this.prisma.collection.findFirst({
      where: { ownerId: userId, type: 'USER' },
    });
    if (existing) return existing;
    return this.prisma.collection.create({
      data: {
        name: OWN_NAME,
        type: 'USER',
        ownerId: userId,
        hue: OWN_HUE,
        blurb: OWN_BLURB,
        dailyGoal: DEFAULT_DAILY,
      },
    });
  }

  /** Adds a word to the caller's own collection. */
  async addWord(userId: string, draft: {
    word: string;
    pos?: string;
    gloss?: string;
    example?: string;
    ipa?: string;
    audio?: string;
  }): Promise<WordDto> {
    const collection = await this.ownCollection(userId);
    const word = draft.word.trim().toLowerCase();

    const clash = await this.prisma.word.findFirst({
      where: { word, collection: { OR: [{ ownerId: null }, { ownerId: userId }] } },
      select: { id: true },
    });
    if (clash) throw new ConflictException(`${word} is already in your library.`);

    const row = await this.prisma.word.create({
      data: {
        word,
        collectionId: collection.id,
        type: 'USER',
        pos: draft.pos?.trim() || null,
        gloss: draft.gloss?.trim() || null,
        example: draft.example?.trim() || null,
        ipa: draft.ipa?.trim() || null,
        audio: draft.audio?.trim() || null,
        senses: [],
        family: [],
        sources: [],
      },
    });
    return LibraryService.toWord({ ...row, progress: [] });
  }

  /**
   * Words with the caller's own mastery folded in. Anonymous callers get a
   * list where everything reads as unseen, which is exactly right for a guest.
   */
  async words(userId: string | null): Promise<WordDto[]> {
    const rows = await this.prisma.word.findMany({
      /* only the shared collections and the caller's own */
      where: { collection: { OR: [{ ownerId: null }, ...(userId ? [{ ownerId: userId }] : [])] } },
      orderBy: [{ rank: 'asc' }, { word: 'asc' }],
      include: userId
        ? { progress: { where: { userId }, select: { mastery: true } } }
        : undefined,
    });

    return rows.map((w) => LibraryService.toWord(w));
  }

  /** Words the caller has left a note against — the "misses" strip. */
  async misses(userId: string | null): Promise<MissDto[]> {
    if (!userId) return [];
    const rows = await this.prisma.userWordProgress.findMany({
      where: { userId, note: { not: null } },
      orderBy: { lastReviewedAt: 'desc' },
      include: { word: { select: { word: true } } },
    });
    return rows.map((p) => ({
      word: p.word.word,
      note: p.note ?? '',
      ago: p.lastReviewedAt ? ago(p.lastReviewedAt) : '',
    }));
  }

  /** One round trip for everything the shell needs to render. */
  async bootstrap(userId: string | null): Promise<BootstrapDto> {
    const journey = await this.journey(userId);
    const [collections, words, misses, sessions, queue, served] = await Promise.all([
      this.collections(userId),
      this.words(userId),
      this.misses(userId),
      this.study.history(userId),
      this.study.liveQueue(userId, journey?.collection ?? null),
      this.study.served(userId),
    ]);
    // Roots have no table yet; the Today screen hides the section when empty.
    return { collections, words, roots: [], misses, journey, sessions, queue, served };
  }

  /** The journey the learner last opened, which is the one Today serves. */
  async journey(userId: string | null): Promise<JourneyDto | null> {
    if (!userId) return null;
    const row = await this.prisma.userJourney.findFirst({
      where: { userId },
      orderBy: { lastOpenedAt: 'desc' },
    });
    return row ? LibraryService.toJourney(row) : null;
  }

  /**
   * Starting a collection you are already on must not reset its day count,
   * so `startedAt` is only written when the row is created.
   */
  async startJourney(
    userId: string,
    collectionId: string,
    daily: number,
  ): Promise<JourneyDto> {
    const row = await this.prisma.userJourney.upsert({
      where: { userId_collectionId: { userId, collectionId } },
      create: { userId, collectionId, dailyGoal: daily },
      update: { dailyGoal: daily, lastOpenedAt: new Date() },
    });
    return LibraryService.toJourney(row);
  }

  /** Rate changes and drill position, for the journey already in progress. */
  async updateJourney(
    userId: string,
    collectionId: string,
    patch: { daily?: number; position?: number; tier?: number | null },
  ): Promise<JourneyDto | null> {
    const existing = await this.prisma.userJourney.findUnique({
      where: { userId_collectionId: { userId, collectionId } },
    });
    if (!existing) return null;
    const row = await this.prisma.userJourney.update({
      where: { id: existing.id },
      data: {
        ...(patch.daily === undefined ? {} : { dailyGoal: patch.daily }),
        ...(patch.position === undefined ? {} : { position: patch.position }),
        ...(patch.tier === undefined ? {} : { tier: patch.tier }),
      },
    });
    return LibraryService.toJourney(row);
  }

  /** One row as the client renders it. Shared by the list and by addWord. */
  private static toWord(w: {
    id: string;
    word: string;
    collectionId: string;
    rank: number | null;
    tier: number | null;
    pos: string | null;
    gloss: string | null;
    example: string | null;
    sources: string[];
    ipa: string | null;
    senses: string[];
    morphs: unknown;
    origin: string | null;
    family: string[];
    audio: string | null;
    progress?: { mastery: number }[];
  }): WordDto {
    const origin = w.origin ?? '';
    return {
      id: w.id,
      word: w.word,
      collection: w.collectionId,
      rank: w.rank ?? 0,
      tier: w.tier ?? 0,
      pos: w.pos ?? '',
      gloss: w.gloss ?? '',
      example: w.example ?? '',
      sources: w.sources,
      mastery: w.progress?.[0]?.mastery ?? 0,
      ipa: w.ipa ?? '',
      senses: w.senses,
      morphs: toMorphs(w.morphs),
      origin,
      family: w.family,
      hasEtymology: origin.length > 0,
      audio: w.audio ?? '',
    };
  }

  private static toJourney(row: {
    collectionId: string;
    dailyGoal: number;
    startedAt: Date;
    position: number;
    tier: number | null;
  }): JourneyDto {
    return {
      collection: row.collectionId,
      daily: row.dailyGoal,
      startedAt: row.startedAt.toISOString(),
      position: row.position,
      tier: row.tier,
    };
  }
}
