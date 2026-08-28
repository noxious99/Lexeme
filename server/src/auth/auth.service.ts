import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import { randomBytes, randomInt } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';

/* Look-alike characters are left out so a guest can read their own name
   back off the screen without wondering about l versus 1. */
const SUFFIX_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SUFFIX_LENGTH = 5;

/** guest_k7m2p — short enough to read, 28.6M combinations before luck runs out. */
function guestUsername(): string {
  let suffix = '';
  for (let i = 0; i < SUFFIX_LENGTH; i++) {
    suffix += SUFFIX_ALPHABET[randomInt(SUFFIX_ALPHABET.length)];
  }
  return `guest_${suffix}`;
}

export type AccountDto = {
  id: string;
  type: string;
  email: string | null;
  displayName: string | null;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Email local-part, disambiguated only if it is already taken. */
  private async freeUsername(email: string): Promise<string> {
    const base = (email.split('@')[0] || 'learner').replace(/[^a-z0-9._-]/gi, '') || 'learner';
    for (let n = 0; ; n++) {
      const candidate = n === 0 ? base : `${base}${n}`;
      const taken = await this.prisma.user.findUnique({ where: { username: candidate } });
      if (!taken) return candidate;
    }
  }

  /**
   * A guest is a real row, so progress can be written against it and later
   * claimed by adding an email. It has no address and no usable password:
   * `.invalid` is reserved by RFC 2606 and can never be a real domain, and
   * the hash is of random bytes nobody holds, so `login` can never match it.
   */
  async guest(): Promise<AccountDto> {
    const passwordHash = await hash(randomBytes(32).toString('hex'));

    for (let attempt = 0; attempt < 5; attempt++) {
      const username = guestUsername();
      const taken = await this.prisma.user.findUnique({ where: { username } });
      if (taken) continue;
      const user = await this.prisma.user.create({
        data: {
          username,
          email: `${username}@guest.invalid`,
          passwordHash,
          type: 'GUEST',
        },
      });
      return this.toAccount(user);
    }
    throw new ConflictException('Could not find a free guest name. Try again.');
  }

  /**
   * Lets a guest come back after signing out, when there is no email and no
   * password to sign in with. The client keeps this; it is only ever worth
   * anything while the account is still a guest, which `resume` enforces.
   */
  resumeToken(id: string): string {
    return this.jwt.sign({ sub: id, kind: 'guest' });
  }

  async resume(token: string): Promise<AccountDto> {
    let payload: { sub?: unknown; kind?: unknown };
    try {
      payload = this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException('That guest session has expired.');
    }
    if (payload.kind !== 'guest' || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('That is not a guest session.');
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    /* Once a guest has been claimed it is a real account with a password,
       and a token anyone could have copied must stop opening it. */
    if (!user || user.type !== 'GUEST') {
      throw new UnauthorizedException('That guest account is no longer available.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return this.toAccount(user);
  }

  /**
   * Turns the guest you already are into a member, keeping the same row — so
   * every word you have graded comes with you. This is the whole reason a
   * guest is an account rather than a local placeholder.
   */
  async claim(userId: string, email: string, password: string): Promise<AccountDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Sign in again to do that.');
    if (user.type !== 'GUEST') {
      throw new BadRequestException('This account already has an email.');
    }

    const normalised = email.trim().toLowerCase();
    const taken = await this.prisma.user.findUnique({ where: { email: normalised } });
    if (taken) throw new ConflictException('An account with that email already exists.');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        email: normalised,
        /* the guest_ name was a stand-in; give them one from their email */
        username: await this.freeUsername(normalised),
        passwordHash: await hash(password),
        type: 'MEMBER',
      },
    });
    return this.toAccount(updated);
  }

  async register(email: string, password: string): Promise<AccountDto> {
    const normalised = email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email: normalised } })) {
      throw new ConflictException('An account with that email already exists.');
    }
    const user = await this.prisma.user.create({
      data: {
        email: normalised,
        username: await this.freeUsername(normalised),
        passwordHash: await hash(password),
        type: 'MEMBER',
      },
    });
    return this.toAccount(user);
  }

  async login(email: string, password: string): Promise<AccountDto> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    // Same error either way, so the response cannot be used to probe for emails.
    if (!user || !(await verify(user.passwordHash, password))) {
      throw new UnauthorizedException('That email and password do not match.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return this.toAccount(user);
  }

  async byId(id: string): Promise<AccountDto | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? this.toAccount(user) : null;
  }

  token(id: string): string {
    return this.jwt.sign({ sub: id });
  }

  private toAccount(user: {
    id: string;
    type: string;
    email: string;
    displayName: string | null;
    username: string;
  }): AccountDto {
    return {
      id: user.id,
      type: user.type,
      /* the placeholder address is an implementation detail of the schema's
         NOT NULL, so it never leaves the server */
      email: user.type === 'GUEST' ? null : user.email,
      displayName: user.displayName ?? user.username,
    };
  }
}
