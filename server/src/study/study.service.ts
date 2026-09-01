import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  type Grade,
  type GradeResult,
  type SessionDto,
  type SessionWordDto,
  fromEnumGrade,
  isHeld,
  nextMastery,
  toEnumGrade,
} from './study.types.js';

/** How many past sittings the profile shows. */
const HISTORY_DAYS = 30;

/**
 * How long a sitting stays yours.
 *
 * A day here is a day of the learner's journey, not a date on a calendar.
 * Someone who starts at eleven at night should still be in the same sitting
 * at eight the next morning — a rollover at local midnight would cut their
 * evening in half and hand them a fresh queue mid-session. Counting from
 * when they actually began also means timezones never enter into it.
 */
const SESSION_HOURS = 24;
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;

type SessionRow = {
  dayNumber: number;
  day: string;
  collectionId: string;
  tier: number | null;
  planned: number;
  position: number;
  reviewed: number;
  held: number;
  slipped: number;
  startedAt: Date;
  endedAt: Date | null;
};

@Injectable()
export class StudyService {
  constructor(private readonly prisma: PrismaService) {}

  /** The sitting still inside its 24 hours, if there is one. */
  private async current(userId: string, collectionId: string, now = new Date()) {
    const latest = await this.prisma.studySession.findFirst({
      where: { userId, collectionId },
      orderBy: { dayNumber: 'desc' },
    });
    if (!latest) return null;
    const live = now.getTime() - latest.startedAt.getTime() < SESSION_MS;
    return live ? latest : null;
  }

  /**
   * Today's sitting, opened if the last one has lapsed.
   *
   * A lapsed sitting is never resumed: the queue it counted against no
   * longer exists. Nothing is lost by that — a word you did not master is
   * still unmastered, so it is still due, and it returns at the head of the
   * next queue on its own.
   */
  async openSession(
    userId: string,
    collectionId: string,
    tier: number | null,
    wordIds: string[],
    /** An earlier day being given the queue it never saved. A sitting with
        no frozen words never really started — there is nothing in it to go
        back to — so it is filled now rather than left as a dead entry. */
    dayNumber?: number,
  ): Promise<SessionDto> {
    const live = dayNumber
      ? await this.sessionOf(userId, dayNumber)
      : await this.ensureSession(userId, collectionId, tier);

    /* The queue is written once and then left alone. Recomputing it from
       live mastery would drop a word the moment it reaches mastered, which
       reindexes everything still to come and skips the next one. */
    const already = await this.prisma.sessionWord.count({ where: { sessionId: live.id } });
    if (already === 0 && wordIds.length) {
      await this.prisma.sessionWord.createMany({
        data: wordIds.map((wordId, position) => ({ sessionId: live.id, wordId, position })),
        skipDuplicates: true,
      });
    }

    const planned = await this.prisma.sessionWord.count({ where: { sessionId: live.id } });

    /* A sitting that had no queue may still carry a tally, from a grade
       recorded against it before one was frozen. Those counts have no rows
       behind them, so once it is given a queue they are recomputed from
       what is actually graded in it — otherwise it would open claiming
       progress that nothing in the sitting can show. */
    const filled = already === 0 && planned > 0;
    const graded = filled
      ? await this.prisma.sessionWord.findMany({
          where: { sessionId: live.id, grade: { not: null } },
          select: { grade: true },
        })
      : [];
    const tally = filled
      ? {
          reviewed: graded.length,
          position: graded.length,
          held: graded.filter((g) => isHeld(fromEnumGrade(g.grade)!)).length,
          slipped: graded.filter((g) => !isHeld(fromEnumGrade(g.grade)!)).length,
          endedAt: null,
        }
      : {};

    const row = await this.prisma.studySession.update({
      where: { id: live.id },
      data: { tier, planned, ...tally },
    });
    return StudyService.toSession(row);
  }

  /** The words of one sitting, in the order it froze them. */
  async sessionWords(userId: string, dayNumber: number): Promise<SessionWordDto[]> {
    const session = await this.prisma.studySession.findFirst({
      where: { userId, dayNumber },
      select: { id: true },
    });
    if (!session) return [];
    const rows = await this.prisma.sessionWord.findMany({
      where: { sessionId: session.id },
      orderBy: { position: 'asc' },
      include: { word: { select: { word: true } } },
    });
    return rows.map((r) => ({
      word: r.wordId,
      headword: r.word.word,
      position: r.position,
      grade: fromEnumGrade(r.grade),
      masteryBefore: r.masteryBefore,
      masteryAfter: r.masteryAfter,
    }));
  }

  /** The live sitting, opening the next one if the last has lapsed. */
  private async ensureSession(userId: string, collectionId: string, tier: number | null) {
    const now = new Date();
    const live = await this.current(userId, collectionId, now);
    if (live) return live;

    const previous = await this.prisma.studySession.findFirst({
      where: { userId, collectionId },
      orderBy: { dayNumber: 'desc' },
      select: { id: true, dayNumber: true, endedAt: true },
    });
    if (previous && !previous.endedAt) {
      await this.prisma.studySession.update({
        where: { id: previous.id },
        data: { endedAt: now },
      });
    }
    return this.prisma.studySession.create({
      data: {
        userId,
        collectionId,
        dayNumber: (previous?.dayNumber ?? 0) + 1,
        day: StudyService.dateOf(now),
        tier,
      },
    });
  }

  async liveSession(userId: string | null, collectionId: string | null): Promise<SessionDto | null> {
    if (!userId || !collectionId) return null;
    const row = await this.current(userId, collectionId);
    return row ? StudyService.toSession(row) : null;
  }

  /**
   * The frozen queue of the live sitting, in order, with the grade already
   * given to each — so the drill can walk backwards and show what you said
   * rather than asking again.
   */
  async liveQueue(
    userId: string | null,
    collectionId: string | null,
  ): Promise<{ word: string; grade: Grade | null }[]> {
    if (!userId || !collectionId) return [];
    const live = await this.current(userId, collectionId);
    if (!live) return [];
    const rows = await this.prisma.sessionWord.findMany({
      where: { sessionId: live.id },
      orderBy: { position: 'asc' },
      select: { wordId: true, grade: true },
    });
    return rows.map((r) => ({ word: r.wordId, grade: fromEnumGrade(r.grade) }));
  }

  /** The sittings behind you, newest first. */
  async history(userId: string | null): Promise<SessionDto[]> {
    if (!userId) return [];
    const rows = await this.prisma.studySession.findMany({
      where: { userId },
      orderBy: [{ startedAt: 'desc' }],
      take: HISTORY_DAYS,
      include: { _count: { select: { words: true } } },
    });
    /* Two different numbers, and the difference matters. `planned` is what
       the sitting set out to do; `queued` is what it actually froze, which
       can be less — an older sitting may say 24 while holding nothing. Say
       "1 of 24" from the first, and offer to reopen only on the second, or
       a day that saved no queue looks finished when it plainly was not. */
    return rows.map((row) => ({
      ...StudyService.toSession(row),
      queued: row._count.words,
    }));
  }

  /**
   * One graded word: the word's standing and the sitting's tally move
   * together, so a session can never claim more reviews than there are
   * progress rows behind it.
   */
  async grade(
    userId: string,
    wordId: string,
    grade: Grade,
    tier: number | null,
    /** The journey being studied. A word you added lives in your own
        collection but is practised inside whatever journey you are on, so
        the sitting it counts towards is the journey's, not the word's. */
    collectionId?: string,
    /** Which sitting the grade belongs to. Given when the learner is
        finishing an earlier day from the previous-sittings card; omitted
        for the day they are on now. */
    dayNumber?: number,
  ): Promise<GradeResult> {
    const word = await this.prisma.word.findUnique({
      where: { id: wordId },
      select: { id: true, collectionId: true },
    });
    if (!word) throw new NotFoundException('No such word.');

    /* Finishing an earlier day writes into that day's sitting, so its tally
       and its frozen queue stay the record of what happened. Otherwise:
       grading outside a live sitting opens one, so a grade is never dropped
       — a session that lapsed mid-drill should not cost the learner a word. */
    const live = dayNumber
      ? await this.sessionOf(userId, dayNumber)
      : await this.ensureSession(userId, collectionId ?? word.collectionId, tier);

    const existing = await this.prisma.userWordProgress.findUnique({
      where: { userId_wordId: { userId, wordId } },
      select: { mastery: true },
    });
    const mastery = nextMastery(existing?.mastery ?? 0, grade);
    const held = isHeld(grade);

    /* Going back and changing a grade is a correction, not another review.
       Counting it twice would let someone inflate a day's tally simply by
       stepping backwards, so only a first grade moves reviewed and
       position; a change only moves held against slipped. */
    const already = await this.prisma.sessionWord.findUnique({
      where: { sessionId_wordId: { sessionId: live.id, wordId } },
      select: { grade: true },
    });
    const first = !already?.grade;
    const wasHeld = already?.grade ? isHeld(fromEnumGrade(already.grade)!) : null;

    const tally = first
      ? {
          reviewed: { increment: 1 },
          position: { increment: 1 },
          ...(held ? { held: { increment: 1 } } : { slipped: { increment: 1 } }),
        }
      : wasHeld === held
        ? {}
        : held
          ? { held: { increment: 1 }, slipped: { decrement: 1 } }
          : { held: { decrement: 1 }, slipped: { increment: 1 } };

    const [, , session] = await this.prisma.$transaction([
      /* the sitting's own record of this word: what it was, what it became */
      this.prisma.sessionWord.upsert({
        where: { sessionId_wordId: { sessionId: live.id, wordId } },
        create: {
          sessionId: live.id,
          wordId,
          position: live.position,
          grade: toEnumGrade(grade),
          masteryBefore: existing?.mastery ?? 0,
          masteryAfter: mastery,
          reviewedAt: new Date(),
        },
        update: {
          grade: toEnumGrade(grade),
          masteryBefore: existing?.mastery ?? 0,
          masteryAfter: mastery,
          reviewedAt: new Date(),
        },
      }),
      this.prisma.userWordProgress.upsert({
        where: { userId_wordId: { userId, wordId } },
        create: {
          userId,
          wordId,
          mastery,
          missCount: grade === 'miss' ? 1 : 0,
          lastReviewedAt: new Date(),
        },
        update: {
          mastery,
          lastReviewedAt: new Date(),
          ...(grade === 'miss' ? { missCount: { increment: 1 } } : {}),
        },
      }),
      this.prisma.studySession.update({ where: { id: live.id }, data: tally }),
    ]);

    return { mastery, session: StudyService.toSession(session) };
  }

  /**
   * Every word this learner has already been served, in any sitting.
   *
   * This is what "where the journey has got to" means. Counting words per
   * day and multiplying does not survive contact with reality: a sitting
   * may have frozen a queue that was not a contiguous slice, the daily
   * rate can change, and a day can pass with no sitting at all. What a
   * learner has actually been shown is a fact, not an inference.
   */
  async served(userId: string | null): Promise<string[]> {
    if (!userId) return [];
    const rows = await this.prisma.sessionWord.findMany({
      where: { session: { userId } },
      select: { wordId: true },
      distinct: ['wordId'],
    });
    return rows.map((r) => r.wordId);
  }

  /** One of the learner's own sittings, by day number. */
  private async sessionOf(userId: string, dayNumber: number) {
    const row = await this.prisma.studySession.findFirst({ where: { userId, dayNumber } });
    if (!row) throw new NotFoundException('No such sitting.');
    return row;
  }

  /** Marks the sitting's queue as worked through. */
  async endSession(userId: string, collectionId: string): Promise<SessionDto | null> {
    const live = await this.current(userId, collectionId);
    if (!live) return null;
    const ended = await this.prisma.studySession.update({
      where: { id: live.id },
      data: { endedAt: new Date() },
    });
    return StudyService.toSession(ended);
  }

  private static dateOf(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  private static toSession(row: SessionRow): SessionDto {
    const endsAt = new Date(row.startedAt.getTime() + SESSION_MS);
    return {
      dayNumber: row.dayNumber,
      day: row.day,
      collection: row.collectionId,
      tier: row.tier,
      planned: row.planned,
      position: row.position,
      reviewed: row.reviewed,
      held: row.held,
      slipped: row.slipped,
      finished: row.endedAt !== null,
      startedAt: row.startedAt.toISOString(),
      /** when this sitting stops being the current one */
      endsAt: endsAt.toISOString(),
    };
  }
}
