import 'dotenv/config';

import { defineConfig } from 'prisma/config';

const url = process.env.DB_URI;

if (!url) {
  throw new Error('DB_URI is not set. Copy .env.example to .env and fill it in.');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // Neon's pooled endpoint cannot run migrations (PgBouncer blocks the
    // advisory locks Migrate needs). Set DIRECT_DB_URI to the non-pooled
    // host and it will be preferred here.
    url: process.env.DIRECT_DB_URI ?? url,
  },
});
