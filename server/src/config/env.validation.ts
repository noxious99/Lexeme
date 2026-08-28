export type Env = {
  DB_URI: string;
  JWT_SECRET: string;
  DIRECT_DB_URI?: string;
  PORT?: string;
  /* Comma-separated origins the deployed client is served from. Required in
     production: a credentialed request cannot be answered with a wildcard, so
     an origin that is not listed here is blocked by the browser. */
  CLIENT_ORIGIN?: string;
  NODE_ENV?: string;
  /* The sentence checker and the question writer. Optional: without it
     /compose/check answers 503 and the client falls back to its own offline
     check, and the question bank stays at whatever was seeded. */
  GEMINI_API_KEY?: string;
  GEMINI_BASE_URL?: string;
  GEMINI_MODEL?: string;
};

/**
 * Fail at boot rather than on the first request if the environment is
 * incomplete — a missing JWT secret would otherwise surface as a 500 at login.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const required = ['DB_URI', 'JWT_SECRET'] as const;
  const missing = required.filter(
    (key) => typeof raw[key] !== 'string' || (raw[key] as string).trim() === '',
  );
  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env and fill them in.',
    );
  }
  return raw as Env;
}
