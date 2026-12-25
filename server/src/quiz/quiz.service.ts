import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { daysBetween, dueAfter, masteryOf, review } from '../study/memory.js';
import { QuestionWriterService } from './question-writer.service.js';

/** How deep a word's pool is kept for a shared collection. */
const POOL = 6;
/** A word only one person will ever see does not need six. */
const OWN_POOL = 2;
/** How many questions a paper over everything met runs to. */
const PAPER = 10;

export type QuizOptionDto = {
  id: string;
  text: string;
};

export type QuizQuestionDto = {
  id: string;
  word: string;
  headword: string;
  kind: 'COMPLETION' | 'EQUIVALENCE';
  stem: string;
  /** how many options to pick: one, or two for equivalence */
  pick: number;
  options: QuizOptionDto[];
};

export type QuizDto = {
  attempt: string;
  dayNumber: number;
  total: number;
  questions: QuizQuestionDto[];
};

/** A question used inside a sitting. It carries its own answers, because the
    client marks it on the spot and grades the word like any other card. */
export type PracticeDto = {
  word: string;
  kind: 'COMPLETION' | 'EQUIVALENCE';
  stem: string;
  pick: number;
  options: { id: string; text: string; correct: boolean; why: string }[];
};

export type MarkedDto = {
  correct: boolean;
  /** the option ids that were right */
  answer: string[];
  /** id -> why, for every option, so the whole item can be explained */
  why: Record<string, string>;
  progress: { correct: number; answered: number; total: number };
  /** the word's new standing, when getting it wrong moved it */
  mastery: number | null;
};

@Injectable()
export class QuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly writer: QuestionWriterService,
  ) {}

  /**
   * Builds a quiz over one sitting's words.
   *
   * Each word contributes the question the learner has not answered before,
   * so a retake is a different paper. Words whose pool has run dry are
   * topped up first — one call for all of them, not one per word.
   */
  async start(userId: string, dayNumber: number): Promise<QuizDto> {
    const session = await this.prisma.studySession.findFirst({
      where: { userId, dayNumber },
      select: { id: true, dayNumber: true },
    });
    if (!session) throw new NotFoundException('No such sitting.');

    /* Only the words actually reviewed. A sitting that was left half done
       should be quizzed on the half that was done — being tested on words
       you have not met yet teaches nothing and reads as a bug. Once the
       sitting is finished this is every word in it, which is what "quiz
       all" means in practice. */
    const words = await this.prisma.sessionWord.findMany({
      where: { sessionId: session.id, grade: { not: null } },
      orderBy: { position: 'asc' },
      select: { wordId: true, word: { select: { word: true, collection: { select: { ownerId: true } } } } },
    });
    if (!words.length) {
      throw new BadRequestException('Drill a word or two first, then there is something to ask.');
    }

    /* what this learner has already been asked, across every attempt */
    const seen = new Set(
      (
        await this.prisma.quizAnswer.findMany({
          where: { attempt: { userId } },
          select: { questionId: true },
        })
      ).map((a) => a.questionId),
    );

    await this.topUp(userId, words, seen);

    const chosen: { question: QuizQuestionDto; }[] = [];
    for (const w of words) {
      const question = await this.pick(userId, w.wordId, w.word.word, seen);
      if (question) {
        chosen.push({ question });
        seen.add(question.id);
      }
    }
    if (!chosen.length) {
      throw new BadRequestException('The question bank has not reached these words.');
    }

    const attempt = await this.prisma.quizAttempt.create({
      data: { userId, sessionId: session.id, total: chosen.length },
    });

    return {
      attempt: attempt.id,
      dayNumber: session.dayNumber,
      total: chosen.length,
      questions: chosen.map((c) => c.question),
    };
  }

  /**
   * Builds a paper from every word this learner has met.
   *
   * One day's words often have no questions, because the bank covers only part
   * of the list. Across everything met there is nearly always something to ask.
   * Words with a question not yet answered go first.
   */
  async startOverMet(userId: string): Promise<QuizDto> {
    /* an attempt belongs to a sitting, so it goes under the latest one */
    const session = await this.prisma.studySession.findFirst({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      select: { id: true, dayNumber: true },
    });
    if (!session) {
      throw new BadRequestException('Do a sitting first, then there is something to ask.');
    }
    const [words, answers] = await Promise.all([
      this.prisma.word.findMany({
        where: {
          progress: { some: { userId, reps: { gt: 0 } } },
          questions: { some: {} },
          collection: { OR: [{ ownerId: null }, { ownerId: userId }] },
        },
        select: { id: true, word: true, questions: { select: { id: true } } },
      }),
      this.prisma.quizAnswer.findMany({
        where: { attempt: { userId } },
        select: { questionId: true },
      }),
    ]);
    const seen = new Set(answers.map((a) => a.questionId));
    const unseen = (w: (typeof words)[number]) => w.questions.some((q) => !seen.has(q.id));
    const chosen = QuizService.shuffle(words)
      .sort((a, b) => Number(unseen(b)) - Number(unseen(a)))
      .slice(0, PAPER);
    const questions = (
      await Promise.all(chosen.map((w) => this.pick(userId, w.id, w.word, seen)))
    ).filter((q) => q !== null);
    if (!questions.length) {
      throw new BadRequestException('The question bank has not reached the words you have met.');
    }
    const attempt = await this.prisma.quizAttempt.create({
      data: { userId, sessionId: session.id, total: questions.length },
    });
    return {
      attempt: attempt.id,
      dayNumber: session.dayNumber,
      total: questions.length,
      questions,
    };
  }

  /**
   * Fills the pool for words about to be studied, without blocking.
   *
   * Generating on demand costs half a minute, which is a long time to hold
   * someone at a "take the quiz" button. They spend far longer than that on
   * the cards, so the writing happens then and the quiz is ready when they
   * reach it. Failure is silent by design: a cold pool is topped up at the
   * quiz instead, slowly, rather than breaking the drill.
   */
  warm(userId: string, wordIds: string[]): void {
    if (!this.writer.configured || !wordIds.length) return;
    void (async () => {
      try {
        /* read the words themselves, not the sitting's rows: this runs
           alongside the session being opened, so those may not exist yet */
        const rows = await this.prisma.word.findMany({
          where: { id: { in: wordIds } },
          select: { id: true, collection: { select: { ownerId: true } } },
        });
        const words = rows.map((r) => ({ wordId: r.id, word: { collection: r.collection } }));
        const seen = new Set(
          (
            await this.prisma.quizAnswer.findMany({
              where: { attempt: { userId } },
              select: { questionId: true },
            })
          ).map((a) => a.questionId),
        );
        await this.topUp(userId, words, seen);
      } catch {
        /* the quiz will top up on demand if this never finished */
      }
    })();
  }

  /**
   * One question for each of these words that has any, for use as a card.
   *
   * Prefers what this learner has not been asked, then picks at random, and
   * leaves out words with no question rather than writing one now: the sitting
   * has other ways to ask, and nobody should wait on a model mid-flow.
   */
  async practice(userId: string, wordIds: string[]): Promise<PracticeDto[]> {
    if (!wordIds.length) return [];
    this.warm(userId, wordIds);
    const [pool, answered] = await Promise.all([
      this.prisma.question.findMany({
        where: {
          wordId: { in: wordIds },
          word: { collection: { OR: [{ ownerId: null }, { ownerId: userId }] } },
        },
        include: { options: { orderBy: { position: 'asc' } } },
      }),
      this.prisma.quizAnswer.findMany({
        where: { attempt: { userId }, question: { wordId: { in: wordIds } } },
        select: { questionId: true },
      }),
    ]);
    const seen = new Set(answered.map((a) => a.questionId));
    const chosen = new Map<string, (typeof pool)[number]>();
    for (const q of QuizService.shuffle(pool)) {
      const have = chosen.get(q.wordId);
      if (!have || (seen.has(have.id) && !seen.has(q.id))) chosen.set(q.wordId, q);
    }
    return [...chosen.values()].map((q) => {
      return {
        word: q.wordId,
        kind: q.kind,
        stem: q.stem,
        pick: q.kind === 'EQUIVALENCE' ? 2 : 1,
        options: QuizService.shuffle(
          q.options.map((o) => ({ id: o.id, text: o.text, correct: o.isCorrect, why: o.why ?? '' })),
        ),
      };
    });
  }

  /** Tops up any word whose unseen pool has run out, in one batch. */
  private async topUp(
    userId: string,
    words: { wordId: string; word: { collection: { ownerId: string | null } } }[],
    seen: Set<string>,
  ): Promise<void> {
    if (!this.writer.configured) return;

    const thin: string[] = [];
    for (const w of words) {
      const unseen = await this.prisma.question.count({
        where: { wordId: w.wordId, id: { notIn: [...seen] } },
      });
      if (unseen === 0) thin.push(w.wordId);
    }
    if (!thin.length) return;

    /* a personal word is seen by one person, so a deep pool is waste */
    const own = new Set(
      words.filter((w) => w.word.collection.ownerId === userId).map((w) => w.wordId),
    );
    const shared = thin.filter((id) => !own.has(id));
    const personal = thin.filter((id) => own.has(id));

    if (shared.length) await this.writer.top(shared, POOL);
    if (personal.length) await this.writer.top(personal, OWN_POOL);
  }

  /**
   * One question for one word: unseen first, and among equals a stable
   * choice that differs per learner, so two people rarely get the same
   * question from the same pool.
   */
  private async pick(
    userId: string,
    wordId: string,
    headword: string,
    seen: Set<string>,
  ): Promise<QuizQuestionDto | null> {
    const pool = await this.prisma.question.findMany({
      where: { wordId },
      include: { options: { orderBy: { position: 'asc' } } },
    });
    if (!pool.length) return null;

    const fresh = pool.filter((q) => !seen.has(q.id));
    /* everything has been answered before: fall back to the whole pool
       rather than dropping the word out of the quiz */
    const from = fresh.length ? fresh : pool;
    const q = from[QuizService.spread(userId + wordId) % from.length];

    return {
      id: q.id,
      word: wordId,
      headword,
      kind: q.kind,
      stem: q.stem,
      pick: q.kind === 'EQUIVALENCE' ? 2 : 1,
      /* shuffled per attempt, and stripped of which one is right */
      options: QuizService.shuffle(q.options.map((o) => ({ id: o.id, text: o.text }))),
    };
  }

  /**
   * Marks one answer.
   *
   * No model is involved: the right options are known, so this is set
   * comparison. The explanations were written when the question was, which
   * is why answering costs nothing at all.
   */
  async mark(
    userId: string,
    attemptId: string,
    questionId: string,
    chosen: string[],
  ): Promise<MarkedDto> {
    const attempt = await this.prisma.quizAttempt.findFirst({
      where: { id: attemptId, userId },
    });
    if (!attempt) throw new NotFoundException('No such attempt.');
    if (attempt.endedAt) throw new BadRequestException('That quiz is already finished.');

    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      include: { options: true },
    });
    if (!question) throw new NotFoundException('No such question.');

    const right = question.options.filter((o) => o.isCorrect).map((o) => o.id);
    const picked = [...new Set(chosen)];
    /* set equality: half of an equivalence pair is wrong, as on the real
       exam, not half a mark */
    const correct =
      picked.length === right.length && picked.every((id) => right.includes(id));

    await this.prisma.quizAnswer.upsert({
      where: { attemptId_questionId: { attemptId, questionId } },
      create: { attemptId, questionId, chosen: picked, correct },
      update: { chosen: picked, correct },
    });

    const [answered, correctCount] = await Promise.all([
      this.prisma.quizAnswer.count({ where: { attemptId } }),
      this.prisma.quizAnswer.count({ where: { attemptId, correct: true } }),
    ]);
    await this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { correct: correctCount },
    });

    /* Getting it wrong sends the word back. Getting it right does not push
       it forward: the drill is where a word is learned, and a quiz that
       also promoted would let someone climb by guessing. */
    let mastery: number | null = null;
    if (!correct) {
      const now = new Date();
      const key = { userId_wordId: { userId, wordId: question.wordId } };
      const was = await this.prisma.userWordProgress.findUnique({ where: key });
      const after = review(
        was?.stability != null && was.difficulty != null
          ? { stability: was.stability, difficulty: was.difficulty }
          : null,
        was?.lastReviewedAt ? daysBetween(was.lastReviewedAt, now) : 0,
        'miss',
      );
      mastery = masteryOf(after.stability);
      const next = {
        ...after,
        mastery,
        dueAt: dueAfter(now, after.stability),
        reps: (was?.reps ?? 0) + 1,
        missCount: (was?.missCount ?? 0) + 1,
        lastReviewedAt: now,
      };
      await this.prisma.userWordProgress.upsert({
        where: key,
        create: { userId, wordId: question.wordId, ...next },
        update: next,
      });
    }

    return {
      correct,
      answer: right,
      why: Object.fromEntries(question.options.map((o) => [o.id, o.why ?? ''])),
      progress: { correct: correctCount, answered, total: attempt.total },
      mastery,
    };
  }

  async finish(userId: string, attemptId: string) {
    const attempt = await this.prisma.quizAttempt.findFirst({ where: { id: attemptId, userId } });
    if (!attempt) throw new NotFoundException('No such attempt.');
    const ended = await this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { endedAt: attempt.endedAt ?? new Date() },
    });
    return { correct: ended.correct, total: ended.total, finished: true };
  }

  /** A stable per-learner spread, so a shared pool is not shared in practice. */
  private static spread(seed: string): number {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  private static shuffle<T>(list: T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      ;[out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}
