import type { CookieOptions } from 'express';

export const SESSION_COOKIE = 'lexeme_session';
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * How the session cookie is written — and, just as importantly, how it is
 * cleared. A cookie is only replaced or removed by a Set-Cookie carrying the
 * *same* name, path, sameSite and secure; get one attribute wrong on the way
 * out and the browser keeps the old cookie, so signing out appears to work and
 * then the next reload signs you back in. Both paths read this.
 *
 * In production the client is served from its own origin — a static host, not
 * this server — so the cookie is cross-site and has to say so. SameSite=None
 * is the only value a browser will send on a cross-site request, and it is
 * only honoured together with Secure, which is why the two move as a pair.
 * Locally the client comes through the Vite proxy on the same origin, where
 * Lax is both sufficient and stricter.
 */
export const crossSite = process.env.NODE_ENV === 'production';

export const sessionCookie: CookieOptions = {
  httpOnly: true,
  sameSite: crossSite ? 'none' : 'lax',
  secure: crossSite,
  path: '/',
};
