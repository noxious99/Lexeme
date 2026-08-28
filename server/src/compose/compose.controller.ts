import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';

import { ComposeService } from './compose.service.js';
import type { CheckRequest, ResultDto } from './compose.types.js';

@Controller('compose')
export class ComposeController {
  constructor(private readonly compose: ComposeService) {}

  /** Judges one learner sentence against the entry they just studied. */
  @Post('check')
  @HttpCode(200) // a judgement, not a new resource
  check(@Body() body: unknown): Promise<ResultDto> {
    return this.compose.check(ComposeController.parse(body));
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
