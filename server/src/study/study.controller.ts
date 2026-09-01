import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
import { QuizService } from '../quiz/quiz.service.js';
import { StudyService } from './study.service.js';
import {
  GRADES,
  type Grade,
  type GradeResult,
  type SessionDto,
  type SessionWordDto,
} from './study.types.js';

@Controller()
export class StudyController {
  constructor(
    private readonly study: StudyService,
    private readonly quiz: QuizService,
  ) {}

  /** Open (or reopen) today's sitting. */
  @Post('session')
  @HttpCode(200)
  session(
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<SessionDto> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    /* the queue itself, in order — the server freezes it rather than
       trusting a count that would drift as mastery moves */
    const words = Array.isArray(body.words)
      ? body.words.filter((w): w is string => typeof w === 'string' && w.trim() !== '')
      : [];
    /* start writing questions for these words now, while the learner is
       still on the cards, so the quiz afterwards opens instantly */
    this.quiz.warm(userId, words);

    return this.study.openSession(
      userId,
      StudyController.text(body.collection, 'collection'),
      StudyController.tier(body.tier),
      words,
      /* set when an earlier day is being given the queue it never saved */
      StudyController.day(body.day),
    );
  }

  /** The words of one past sitting, for revisiting it. */
  @Get('sessions/:dayNumber/words')
  words(
    @Param('dayNumber') dayNumber: string,
    @CurrentUserId() userId: string | null,
  ): Promise<SessionWordDto[]> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    const n = Math.trunc(Number(dayNumber));
    if (!Number.isInteger(n) || n < 1) throw new BadRequestException('That is not a day.');
    return this.study.sessionWords(userId, n);
  }

  /** Finish today's sitting. */
  @Post('session/end')
  @HttpCode(200)
  end(
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<SessionDto | null> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    return this.study.endSession(userId, StudyController.text(body.collection, 'collection'));
  }

  /** One graded word. */
  @Post('progress')
  @HttpCode(200)
  grade(
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<GradeResult> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    const grade = body.grade;
    if (typeof grade !== 'string' || !GRADES.includes(grade as Grade)) {
      throw new BadRequestException('That is not a grade.');
    }
    return this.study.grade(
      userId,
      StudyController.text(body.word, 'word'),
      grade as Grade,
      StudyController.tier(body.tier),
      typeof body.collection === 'string' && body.collection.trim()
        ? body.collection.trim()
        : undefined,
      /* set when finishing an earlier day, so the grade lands in that
         sitting's tally rather than today's */
      StudyController.day(body.day),
    );
  }

  /** The sittings behind you. */
  @Get('sessions')
  history(@CurrentUserId() userId: string | null): Promise<SessionDto[]> {
    return this.study.history(userId);
  }

  /** An optional day number: a positive integer, or nothing. */
  private static day(value: unknown): number | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const n = Math.trunc(Number(value));
    if (!Number.isInteger(n) || n < 1) throw new BadRequestException('That is not a day.');
    return n;
  }

  private static text(value: unknown, what: string): string {
    const s = typeof value === 'string' ? value.trim() : '';
    if (!s) throw new BadRequestException(`Say which ${what}.`);
    return s;
  }

  private static tier(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    const n = Math.trunc(Number(value));
    if (!Number.isInteger(n) || n < 0 || n > 5) throw new BadRequestException('That is not a tier.');
    return n;
  }
}
