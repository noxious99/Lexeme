import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
import { type PracticeDto, QuizService } from '../quiz/quiz.service.js';
import { StudyService } from './study.service.js';
import { GRADES, type Grade, type GradeResult, type SessionDto } from './study.types.js';

/** More than any one sitting holds; stops a request asking for the world. */
const MAX_WORDS = 200;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Controller()
export class StudyController {
  constructor(
    private readonly study: StudyService,
    private readonly quiz: QuizService,
  ) {}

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
    const word = typeof body.word === 'string' ? body.word.trim() : '';
    if (!UUID.test(word)) throw new BadRequestException('Say which word.');
    return this.study.grade(
      userId,
      word,
      grade as Grade,
      typeof body.collection === 'string' && UUID.test(body.collection)
        ? body.collection
        : undefined,
    );
  }

  /** Takes back the last grade given. */
  @Post('progress/undo')
  @HttpCode(200)
  undo(@CurrentUserId() userId: string | null): Promise<GradeResult> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    return this.study.undo(userId);
  }

  /** One exam-style question for each word that has any, answers included:
      this is practice inside a sitting, and marking has to be instant. */
  @Post('practice')
  @HttpCode(200)
  practice(
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<PracticeDto[]> {
    if (!userId) throw new UnauthorizedException('Sign in to study.');
    const words = Array.isArray(body.words)
      ? body.words.filter((w): w is string => typeof w === 'string' && UUID.test(w))
      : [];
    return this.quiz.practice(userId, words.slice(0, MAX_WORDS));
  }

  /** The sittings behind you. */
  @Get('sessions')
  history(@CurrentUserId() userId: string | null): Promise<SessionDto[]> {
    return this.study.history(userId);
  }
}
