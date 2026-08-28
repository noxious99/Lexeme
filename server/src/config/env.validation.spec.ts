import { describe, expect, it } from 'vitest';

import { validateEnv } from './env.validation.js';

const complete = { DB_URI: 'postgresql://localhost/lexeme', JWT_SECRET: 'secret' };

/**
 * The point of validating at boot is that a missing secret should stop the
 * process, not surface as a 500 the first time somebody tries to log in.
 */
describe('validateEnv', () => {
  it('accepts an environment with both required values', () => {
    expect(validateEnv({ ...complete })).toMatchObject(complete);
  });

  it('names every missing variable at once, not just the first', () => {
    expect(() => validateEnv({})).toThrow(/DB_URI, JWT_SECRET/);
  });

  it('rejects a variable that is present but blank', () => {
    expect(() => validateEnv({ ...complete, JWT_SECRET: '   ' })).toThrow(/JWT_SECRET/);
  });

  it('rejects a non-string value', () => {
    expect(() => validateEnv({ ...complete, DB_URI: 5 })).toThrow(/DB_URI/);
  });

  it('points at .env.example so the fix is obvious', () => {
    expect(() => validateEnv({})).toThrow(/\.env\.example/);
  });

  it('leaves the optional values alone', () => {
    const env = validateEnv({ ...complete, PORT: '3000', GEMINI_API_KEY: '' });
    expect(env.PORT).toBe('3000');
    expect(env.GEMINI_API_KEY).toBe('');
  });
});
