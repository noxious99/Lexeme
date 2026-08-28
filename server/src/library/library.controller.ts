import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UnauthorizedException,
} from '@nestjs/common';

import { CurrentUserId } from '../auth/current-user.decorator.js';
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

  /** The rate, or how far into today's queue the drill has got. */
  @Patch('journey')
  async patch(
    @Body()
    body: { collection?: unknown; daily?: unknown; position?: unknown; tier?: unknown },
    @CurrentUserId() userId: string | null,
  ): Promise<JourneyDto | null> {
    if (!userId) throw new UnauthorizedException('Sign in to do that.');
    const collection = typeof body?.collection === 'string' ? body.collection.trim() : '';
    if (!collection) throw new BadRequestException('Say which collection.');
    return this.library.updateJourney(userId, collection, {
      daily: body?.daily === undefined ? undefined : LibraryController.daily(body.daily),
      position:
        body?.position === undefined
          ? undefined
          : Math.max(0, Math.trunc(Number(body.position) || 0)),
      tier: body?.tier === undefined ? undefined : LibraryController.tier(body.tier),
    });
  }

  /** null means "every tier"; otherwise one of the six bands. */
  private static tier(value: unknown): number | null {
    if (value === null) return null;
    const n = Math.trunc(Number(value));
    if (!Number.isInteger(n) || n < 0 || n > 5) {
      throw new BadRequestException('That is not a tier.');
    }
    return n;
  }

  private static daily(value: unknown): number {
    const n = Math.trunc(Number(value));
    if (!Number.isFinite(n) || n < MIN_DAILY || n > MAX_DAILY) {
      throw new BadRequestException(`Words a day must be between ${MIN_DAILY} and ${MAX_DAILY}.`);
    }
    return n;
  }
}
