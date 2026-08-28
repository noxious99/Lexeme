import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';

import { CurrentUserId } from './current-user.decorator.js';
import { SESSION_COOKIE, SESSION_MAX_AGE_MS, sessionCookie } from './auth.constants.js';
import { AuthService, type AccountDto } from './auth.service.js';

type Credentials = { email?: unknown; password?: unknown };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private static parse(body: Credentials): { email: string; password: string } {
    const { email, password } = body ?? {};
    if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      throw new BadRequestException('Enter a valid email address.');
    }
    if (typeof password !== 'string' || password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }
    return { email, password };
  }

  private issue(res: Response, account: AccountDto): AccountDto {
    res.cookie(SESSION_COOKIE, this.auth.token(account.id), {
      ...sessionCookie(),
      maxAge: SESSION_MAX_AGE_MS,
    });
    return account;
  }

  /** One tap, no credentials. Creates the account and signs it in. The
      resume token lets the same guest come back after signing out. */
  @Post('guest')
  async guest(@Res({ passthrough: true }) res: Response) {
    const account = await this.auth.guest();
    this.issue(res, account);
    return { ...account, resumeToken: this.auth.resumeToken(account.id) };
  }

  /** Signs back in as a guest the browser remembers. */
  @Post('guest/resume')
  @HttpCode(200)
  async resume(@Body() body: { token?: unknown }, @Res({ passthrough: true }) res: Response) {
    const token = body?.token;
    if (typeof token !== 'string' || !token.trim()) {
      throw new BadRequestException('No guest session to resume.');
    }
    const account = await this.auth.resume(token.trim());
    this.issue(res, account);
    return { ...account, resumeToken: this.auth.resumeToken(account.id) };
  }

  /** Attaches an email and password to the guest you already are. */
  @Post('claim')
  @HttpCode(200)
  async claim(
    @Body() body: Credentials,
    @CurrentUserId() userId: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!userId) throw new UnauthorizedException('Sign in again to do that.');
    const { email, password } = AuthController.parse(body);
    return this.issue(res, await this.auth.claim(userId, email, password));
  }

  @Post('register')
  async register(@Body() body: Credentials, @Res({ passthrough: true }) res: Response) {
    const { email, password } = AuthController.parse(body);
    return this.issue(res, await this.auth.register(email, password));
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: Credentials, @Res({ passthrough: true }) res: Response) {
    const { email, password } = AuthController.parse(body);
    return this.issue(res, await this.auth.login(email, password));
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    /* the same attributes it was written with, or the browser keeps it */
    res.clearCookie(SESSION_COOKIE, sessionCookie());
  }

  /** Lets the client restore a session on reload. Null when nobody is signed in. */
  @Get('me')
  async me(@CurrentUserId() userId: string | null): Promise<AccountDto | null> {
    return userId ? this.auth.byId(userId) : null;
  }
}
