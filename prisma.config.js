import { defineConfig, env } from 'prisma/config';
import { loadEnv } from './src/env.js';

loadEnv();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  engine: 'classic',
  datasource: {
    url: env('DATABASE_URL'),
  },
  migrations: {
    seed: 'node prisma/seed.js',
  },
});
