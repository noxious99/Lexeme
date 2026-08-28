import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module.js';

/** Where the client is served from in development. */
const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

/**
 * Origins allowed to call the API with credentials.
 *
 * A request that carries cookies cannot be answered with `*` — the browser
 * requires the exact origin echoed back — so this is an allowlist rather than
 * a wildcard, and a deployed client has to be named in CLIENT_ORIGIN.
 */
function origins(): string[] {
  const configured = (process.env.CLIENT_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return [...new Set([...configured, ...DEV_ORIGINS])];
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const allowed = origins();

  /* Render terminates TLS in front of us; without this Express reports every
     request as plain http, which makes req.secure and the client IP wrong. */
  app.set('trust proxy', 1);

  app.use(cookieParser());
  app.enableCors({
    origin: allowed,
    /* the session is a cookie, so the browser only sends it when the response
       says credentials are allowed */
    credentials: true,
  });
  // Everything lives under /api so the Vite dev proxy can forward one prefix.
  app.setGlobalPrefix('api');

  if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN) {
    new Logger('Bootstrap').warn(
      'CLIENT_ORIGIN is not set, so only localhost may call this API. ' +
        'A deployed client will be blocked by CORS until it is listed.',
    );
  }

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
await bootstrap();
