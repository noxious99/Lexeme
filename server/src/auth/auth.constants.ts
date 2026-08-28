import type { CookieOptions } from 'express';

import { isCrossSite } from '../config/origins.js';

export const SESSION_COOKIE = 'lexeme_session';
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * How the session cookie is written — and, just as importantly, how it is
 * cleared. A cookie is only replaced or removed by a Set-Cookie carrying the
 * *same* name, path, sameSite and secure; get one attribute wrong on the way
 * out and the browser keeps the old cookie, so signing out appears to work and
 * then the next reload signs you back in. Both paths read this.
 *
 * It is a function rather than a constant because the environment is not
 * necessarily loaded when this module is imported — .env is read while the app
 * is being constructed, which is after imports resolve. Reading it per request
 * costs nothing and cannot go stale.
 */
export function sessionCookie(): CookieOptions {
  const crossSite = isCrossSite();
  return {
    httpOnly: true,
    sameSite: crossSite ? 'none' : 'lax',
    secure: crossSite,
    path: '/',
  };
}
