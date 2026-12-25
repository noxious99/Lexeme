import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { daysBetween, dueAfter, masteryOf, review } from './memory.js';
import {
  type Grade,
  type GradeResult,
  type SessionDto,
  fromEnumGrade,
  isHeld,
  toEnumGrade,
  toMemory,
} from './study.types.js';

/** How many past sittings the profile shows. */
const HISTORY_DAYS = 60;

/**
 * How long a sitting stays yours.
 *
 * A day here is a day of the learner's journey, not a date on a calendar.
 * Someone who starts at eleven at night should still be in the same sitting
 * at eight the next morning. Counting from when they actually began also
 * means timezones never enter into it.
 */
const SESSION_MS = 24 * 60 * 60 * 1000;

/** Undo is for a slip of the thumb, not for rewriting last week. */
const UNDO_MS = 60 * 60 * 1000;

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

  /** The live sitting, opening the next one if the last has lapsed. */
  private async ensureSession(userId: string, collectionId: string) {
    const now = new Date();
    const latest = await this.prisma.studySession.findFirst({
      where: { userId, collectionId },
      orderBy: { dayNumber: 'desc' },
    });
    if (latest && now.getTime() - latest.startedAt.getTime() < SESSION_MS) return latest;

    if (latest && !latest.endedAt) {
      await this.prisma.studySession.update({ where: { id: latest.id }, data: { endedAt: now } });
    }
    return this.prisma.studySession.create({
      data: {
        userId,
        collectionId,
        dayNumber: (latest?.dayNumber ?? 0) + 1,
        day: now.toISOString().slice(0, 10),
      },
    });
  }

  /** The sittings behind you, newest first. */
  async history(userId: string | null): Promise<SessionDto[]> {
    if (!userId) return [];
    const rows = await this.prisma.studySession.findMany({
      where: { userId },
      orderBy: [{ startedAt: 'desc' }],
      take: HISTORY_DAYS,
    });
    return rows.map(StudyService.toSession);
  }

  /**
   * One graded word.
   *
   * The word's memory, the sitting's tally and the review log move together
   * in one transaction, so a sitting can never claim more reviews than there
   * are rows behind it, and undo always has something exact to go back to.
   */
  async grade(
    userId: string,
    wordId: string,
    grade: Grade,
    /** The journey being studied. A word you added lives in your own
        collection but is practised inside whatever journey you are on, so
        the sitting it counts towards is the journey's, not the word's. */
    collectionId?: string,
  ): Promise<GradeResult> {
    const word = await this.prisma.word.findFirst({
      where: { id: wordId, collection: { OR: [{ ownerId: null }, { ownerId: userId }] } },
      select: { id: true, collectionId: true },
    });
    if (!word) throw new NotFoundException('No such word.');

    const live = await this.ensureSession(userId, collectionId ?? word.collectionId);
    const now = new Date();

    const was = await this.prisma.userWordProgress.findUnique({
      where: { userId_wordId: { userId, wordId } },
    });
    const before =
      was?.stability != null && was.difficulty != null
        ? { stability: was.stability, difficulty: was.difficulty }
        : null;
    const elapsed = was?.lastReviewedAt ? daysBetween(was.lastReviewedAt, now) : 0;
    const after = review(before, elapsed, grade);

    const next = {
      stability: after.stability,
      difficulty: after.difficulty,
      dueAt: dueAfter(now, after.stability),
      mastery: masteryOf(after.stability),
      reps: (was?.reps ?? 0) + 1,
      missCount: (was?.missCount ?? 0) + (grade === 'miss' ? 1 : 0),
      lastReviewedAt: now,
    };

    /* A missed word comes round again inside the same sitting. The first
       answer is the honest one, so only that moves the day's tally. */
    const already = await this.prisma.sessionWord.findUnique({
      where: { sessionId_wordId: { sessionId: live.id, wordId } },
      select: { grade: true },
    });
    const counted = !already?.grade;

    const [progress, session] = await this.prisma.$transaction([
      this.prisma.userWordProgress.upsert({
        where: { userId_wordId: { userId, wordId } },
        create: { userId, wordId, ...next },
        update: next,
      }),
      this.prisma.studySession.update({
        where: { id: live.id },
        data: counted
          ? {
              reviewed: { increment: 1 },
              position: { increment: 1 },
              ...(isHeld(grade) ? { held: { increment: 1 } } : { slipped: { increment: 1 } }),
            }
          : {},
      }),
      this.prisma.sessionWord.upsert({
        where: { sessionId_wordId: { sessionId: live.id, wordId } },
        create: {
          sessionId: live.id,
          wordId,
          position: live.position,
          grade: toEnumGrade(grade),
          masteryBefore: was?.mastery ?? 0,
          masteryAfter: next.mastery,
          reviewedAt: now,
        },
        update: {
          ...(counted ? { grade: toEnumGrade(grade), masteryBefore: was?.mastery ?? 0 } : {}),
          masteryAfter: next.mastery,
          reviewedAt: now,
        },
      }),
      this.prisma.review.create({
        data: {
          userId,
          wordId,
          sessionId: live.id,
          grade: toEnumGrade(grade),
          reviewedAt: now,
          counted,
          beforeMastery: was?.mastery ?? 0,
          beforeMissCount: was?.missCount ?? 0,
          beforeReps: was?.reps ?? 0,
          beforeStability: was?.stability ?? null,
          beforeDifficulty: was?.difficulty ?? null,
          beforeDueAt: was?.dueAt ?? null,
          beforeReviewedAt: was?.lastReviewedAt ?? null,
        },
      }),
    ]);

    return {
      word: wordId,
      mastery: progress.mastery,
      memory: toMemory(progress),
      session: StudyService.toSession(session),
    };
  }

  /** Puts the last review back exactly as it was. */
  async undo(userId: string): Promise<GradeResult> {
    const last = await this.prisma.review.findFirst({
      where: { userId, reviewedAt: { gt: new Date(Date.now() - UNDO_MS) } },
      orderBy: { reviewedAt: 'desc' },
    });
    if (!last) throw new NotFoundException('There is nothing to undo.');

    const held = isHeld(fromEnumGrade(last.grade)!);
    const key = { sessionId_wordId: { sessionId: last.sessionId, wordId: last.wordId } };

    const [progress, session] = await this.prisma.$transaction([
      this.prisma.userWordProgress.update({
        where: { userId_wordId: { userId, wordId: last.wordId } },
        data: {
          mastery: last.beforeMastery,
          missCount: last.beforeMissCount,
          reps: last.beforeReps,
          stability: last.beforeStability,
          difficulty: last.beforeDifficulty,
          dueAt: last.beforeDueAt,
          lastReviewedAt: last.beforeReviewedAt,
        },
      }),
      this.prisma.studySession.update({
        where: { id: last.sessionId },
        data: last.counted
          ? {
              reviewed: { decrement: 1 },
              position: { decrement: 1 },
              ...(held ? { held: { decrement: 1 } } : { slipped: { decrement: 1 } }),
            }
          : {},
      }),
      this.prisma.sessionWord.update({
        where: key,
        data: { masteryAfter: last.beforeMastery, ...(last.counted ? { grade: null } : {}) },
      }),
      this.prisma.review.delete({ where: { id: last.id } }),
    ]);

    return {
      word: last.wordId,
      mastery: progress.mastery,
      memory: toMemory(progress),
      session: StudyService.toSession(session),
    };
  }

  private static toSession(row: SessionRow): SessionDto {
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
      endsAt: new Date(row.startedAt.getTime() + SESSION_MS).toISOString(),
    };
  }
}
