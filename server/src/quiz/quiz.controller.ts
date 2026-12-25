import {
  BadRequestException,
  Body,
  Controller,
  Param,
  Post,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
import { QuizService, type MarkedDto, type QuizDto } from './quiz.service.js';

@Controller('quiz')
export class QuizController {
  constructor(private readonly quiz: QuizService) {}

  /** Builds a quiz over one sitting's words, or over every word met. */
  @Post(':dayNumber')
  @HttpCode(200)
  start(
    @Param('dayNumber') dayNumber: string,
    @CurrentUserId() userId: string | null,
  ): Promise<QuizDto> {
    if (!userId) throw new UnauthorizedException('Sign in to take a quiz.');
    if (dayNumber === 'met') return this.quiz.startOverMet(userId);
    const n = Math.trunc(Number(dayNumber));
    if (!Number.isInteger(n) || n < 1) throw new BadRequestException('That is not a day.');
    return this.quiz.start(userId, n);
  }

  /** Marks one answer and explains every option. */
  @Post('answer/:attempt')
  @HttpCode(200)
  answer(
    @Param('attempt') attempt: string,
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<MarkedDto> {
    if (!userId) throw new UnauthorizedException('Sign in to take a quiz.');
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (!question) throw new BadRequestException('Say which question.');
    const chosen = Array.isArray(body.chosen)
      ? body.chosen.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
      : [];
    if (!chosen.length) throw new BadRequestException('Pick an answer first.');
    return this.quiz.mark(userId, attempt, question, chosen);
  }

  @Post('finish/:attempt')
  @HttpCode(200)
  finish(@Param('attempt') attempt: string, @CurrentUserId() userId: string | null) {
    if (!userId) throw new UnauthorizedException('Sign in to take a quiz.');
    return this.quiz.finish(userId, attempt);
  }
}
