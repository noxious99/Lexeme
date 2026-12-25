import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
import { ComposeService } from './compose.service.js';
import type { CheckRequest, ResultDto } from './compose.types.js';

@Controller('compose')
export class ComposeController {
  constructor(private readonly compose: ComposeService) {}

  /** Judges one learner sentence against the entry they just studied. */
  @Post('check')
  @HttpCode(200) // a judgement, not a new resource
  check(@Body() body: unknown, @CurrentUserId() userId: string | null): Promise<ResultDto> {
    /* every call spends the server's quota, so it is for learners only */
    if (!userId) throw new UnauthorizedException('Sign in to have a sentence checked.');
    return this.compose.check(ComposeController.parse(body));
  }

  /** Answers a question about the word on the card. */
  @Post('ask')
  @HttpCode(200)
  ask(@Body() body: Record<string, unknown>, @CurrentUserId() userId: string | null) {
    if (!userId) throw new UnauthorizedException('Sign in to ask.');
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const word = text(body.word, 60);
    const question = text(body.question, 200);
    if (!word || !question) throw new BadRequestException('Ask something about the word.');
    return this.compose.ask({
      word,
      question,
      pos: text(body.pos, 40),
      senses: Array.isArray(body.senses) ? body.senses.map((s) => text(s, 300)).slice(0, 6) : [],
    });
  }

  private static parse(body: unknown): CheckRequest {
    if (typeof body !== 'object' || body === null) {
      throw new BadRequestException('Send a word and a sentence.');
    }
    const { word, pos, senses, sentence } = body as Record<string, unknown>;

    const cleanWord = typeof word === 'string' ? word.trim() : '';
    if (!cleanWord || cleanWord.length > 60) {
      throw new BadRequestException('Send the word being practised.');
    }

    const cleanSentence = typeof sentence === 'string' ? sentence.trim() : '';
    if (!cleanSentence) {
      throw new BadRequestException('Write a sentence first.');
    }
    if (cleanSentence.length > ComposeService.MAX_SENTENCE) {
      throw new BadRequestException(
        `Keep it to one sentence — ${ComposeService.MAX_SENTENCE} characters at most.`,
      );
    }

    return {
      word: cleanWord,
      pos: typeof pos === 'string' ? pos.trim() : '',
      senses: Array.isArray(senses)
        ? senses.filter((s): s is string => typeof s === 'string' && s.trim() !== '').slice(0, 6)
        : [],
      sentence: cleanSentence,
    };
  }
}
