/**
 * Who is allowed to call this API, and what that implies for the session.
 *
 * Both questions have the same answer, which is why they live together. If a
 * client is served from its own origin, then every request it makes is
 * cross-site: CORS has to name that origin, *and* the session cookie has to be
 * SameSite=None; Secure or the browser will not send it. Deriving the second
 * from the first means there is one thing to configure rather than two that
 * have to agree — and no way to get CORS right while the cookie silently
 * fails, which looks exactly like being signed out for no reason.
 */

/** Where the client runs in development, through the Vite proxy. */
const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

/** Origins named in CLIENT_ORIGIN, comma-separated, without trailing slashes. */
export function clientOrigins(): string[] {
  return (process.env.CLIENT_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

/** The CORS allowlist. Localhost is always on it so dev needs no setup. */
export function allowedOrigins(): string[] {
  return [...new Set([...clientOrigins(), ...DEV_ORIGINS])];
}

/**
 * Whether the session cookie has to survive a cross-site request.
 *
 * True once a client is served from somewhere else over HTTPS. The `https`
 * test is not pedantry: SameSite=None is only honoured together with Secure,
 * and a Secure cookie is not stored over plain HTTP — so for an http origin
 * the pair would be worse than useless, and Lax is the honest answer.
 */
export function isCrossSite(): boolean {
  return clientOrigins().some((o) => o.startsWith('https://'));
}
