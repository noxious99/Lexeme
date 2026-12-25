import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
import { GRADES, type Grade } from '../study/study.types.js';
import { LibraryService } from './library.service.js';
import type {
  BootstrapDto,
  CollectionDto,
  JourneyDto,
  WordDto,
} from './library.types.js';

const MIN_DAILY = 1;
const MAX_DAILY = 200;

@Controller()
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  /** Everything the shell needs, in one round trip. */
  @Get('bootstrap')
  bootstrap(@CurrentUserId() userId: string | null): Promise<BootstrapDto> {
    return this.library.bootstrap(userId);
  }

  @Get('collections')
  collections(@CurrentUserId() userId: string | null): Promise<CollectionDto[]> {
    return this.library.collections(userId);
  }

  /** Adds a word to the caller's own collection, making it on first use. */
  @Post('words')
  @HttpCode(201)
  addWord(
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ): Promise<WordDto> {
    if (!userId) throw new UnauthorizedException('Sign in to add a word.');
    const word = typeof body.word === 'string' ? body.word.trim().toLowerCase() : '';
    if (!/^[a-z][a-z' -]{0,58}$/.test(word)) {
      throw new BadRequestException('Letters only, please.');
    }
    const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 400) : undefined);
    return this.library.addWord(userId, {
      word,
      pos: text(body.pos),
      gloss: text(body.gloss),
      example: text(body.example),
      ipa: text(body.ipa),
      audio: text(body.audio),
    });
  }

  /** The learner's own hook for a word. */
  @Put('words/:id/note')
  note(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ) {
    if (!userId) throw new UnauthorizedException('Sign in to keep a note.');
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 400) : '';
    return this.library.saveNote(userId, id, note);
  }

  /** A sentence they wrote, kept as the word's next cue. */
  @Post('words/:id/sentences')
  @HttpCode(201)
  sentence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUserId() userId: string | null,
  ) {
    if (!userId) throw new UnauthorizedException('Sign in to keep a sentence.');
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 400) : '';
    if (!text) throw new BadRequestException('Write a sentence first.');
    if (!GRADES.includes(body.grade as Grade)) throw new BadRequestException('That is not a grade.');
    return this.library.saveSentence(userId, id, text, body.grade as Grade);
  }

  /** Takes one of the learner's own words back out. */
  @Delete('words/:id')
  @HttpCode(204)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string | null,
  ): Promise<void> {
    if (!userId) throw new UnauthorizedException('Sign in to do that.');
    return this.library.removeWord(userId, id);
  }

  @Get('words')
  words(@CurrentUserId() userId: string | null): Promise<WordDto[]> {
    return this.library.words(userId);
  }

  /** Commit to a collection, or reopen one already committed to. */
  @Post('journey')
  @HttpCode(200)
  journey(
    @Body() body: { collection?: unknown; daily?: unknown },
    @CurrentUserId() userId: string | null,
  ): Promise<JourneyDto> {
    if (!userId) throw new UnauthorizedException('Sign in to start a collection.');
    const collection = typeof body?.collection === 'string' ? body.collection.trim() : '';
    if (!collection) throw new BadRequestException('Say which collection.');
    return this.library.startJourney(userId, collection, LibraryController.daily(body?.daily));
  }

  /** The rate, or the day of the exam. */
  @Patch('journey')
  async patch(
    @Body()
    body: { collection?: unknown; daily?: unknown; examOn?: unknown },
    @CurrentUserId() userId: string | null,
  ): Promise<JourneyDto | null> {
    if (!userId) throw new UnauthorizedException('Sign in to do that.');
    const collection = typeof body?.collection === 'string' ? body.collection.trim() : '';
    if (!collection) throw new BadRequestException('Say which collection.');
    return this.library.updateJourney(userId, collection, {
      daily: body?.daily === undefined ? undefined : LibraryController.daily(body.daily),
      examOn: body?.examOn === undefined ? undefined : LibraryController.date(body.examOn),
    });
  }

  /** YYYY-MM-DD, or null for "nothing booked". */
  private static date(value: unknown): Date | null {
    if (value === null) return null;
    const d = typeof value === 'string' ? new Date(`${value}T00:00:00Z`) : null;
    if (!d || Number.isNaN(d.getTime())) throw new BadRequestException('That is not a date.');
    return d;
  }

  private static daily(value: unknown): number {
    const n = Math.trunc(Number(value));
    if (!Number.isFinite(n) || n < MIN_DAILY || n > MAX_DAILY) {
      throw new BadRequestException(`Words a day must be between ${MIN_DAILY} and ${MAX_DAILY}.`);
    }
    return n;
  }
}
