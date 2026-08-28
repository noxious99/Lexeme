import { Injectable, type NestMiddleware } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, Response } from 'express';

import { SESSION_COOKIE } from './auth.constants.js';

/**
 * Resolves the session cookie into `req.userId` when it is present and valid.
 * Never rejects — routes stay reachable for guests, they just see no progress.
 */
@Injectable()
export class UserContextMiddleware implements NestMiddleware {
  constructor(private readonly jwt: JwtService) {}

  use(req: Request & { userId?: string | null }, _res: Response, next: NextFunction) {
    const token = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];
    req.userId = null;
    if (token) {
      try {
        req.userId = this.jwt.verify<{ sub: string }>(token).sub;
      } catch {
        // expired or tampered — treated as a guest
      }
    }
    next();
  }
}
