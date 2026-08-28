import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module.js';
import { allowedOrigins, clientOrigins, isCrossSite } from './config/origins.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const log = new Logger('Bootstrap');

  /* A host like Render terminates TLS in front of us; without this Express
     reports every request as plain http, so req.secure and the client IP are
     both wrong. */
  app.set('trust proxy', 1);

  app.use(cookieParser());
  app.enableCors({
    /* A request carrying cookies cannot be answered with `*` — the browser
       wants its own origin echoed back — so this is an allowlist. */
    origin: allowedOrigins(),
    credentials: true,
  });
  // Everything lives under /api so the Vite dev proxy can forward one prefix.
  app.setGlobalPrefix('api');

  const remote = clientOrigins();
  if (remote.length) {
    log.log(`Allowing ${remote.join(', ')}, session cookie is ${
      isCrossSite() ? 'SameSite=None; Secure' : 'SameSite=Lax'
    }`);
  } else {
    log.log('CLIENT_ORIGIN is not set: only localhost may call this API.');
  }

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
await bootstrap();
