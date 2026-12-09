import { serve } from '@hono/node-server';
import { createRemoteJWKSet } from 'jose';
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { registerAiLapse } from './ai/lapse.ts';
import { createApp } from './app.ts';
import { createJwtVerifier } from './auth.ts';
import { FixedClock } from './clock/adapters/fixed-clock.ts';
import { SystemClock } from './clock/adapters/system-clock.ts';
import { loadConfig } from './config.ts';
import { createJobs } from './jobs.ts';
import { createExchangeRateApi } from './rates/adapters/exchange-rate-api.ts';
import { registerRatesFetch } from './rates/fetch.ts';
import { supabaseStorage } from './storage/adapters/supabase-storage.ts';

const config = loadConfig(process.env);

const fixedClock = config.fixedClockAt
  ? new FixedClock(config.fixedClockAt)
  : undefined;
const clock = fixedClock ?? new SystemClock();

const pool = new pg.Pool({ connectionString: config.databaseUrl });
const boss = new PgBoss({ connectionString: config.databaseUrl });
boss.on('error', (err) => console.error('pg-boss', err));
await boss.start();

// With the system Clock pg-boss holds each job until its due time and workers poll.
// With a fixed Clock jobs run only through POST /test/clock/advance.
const jobs = createJobs({ boss, clock, deferred: !fixedClock });
await registerAiLapse(jobs, pool, clock);
await registerRatesFetch(jobs, pool, clock, createExchangeRateApi());
if (!fixedClock) await jobs.startWorkers();

const verifier = createJwtVerifier({
  keys: createRemoteJWKSet(new URL(config.jwksUrl)),
  issuer: config.issuer,
});
const app = createApp({
  clock,
  pool,
  verifier,
  jobs,
  corsOrigins: config.corsOrigins,
  ...(fixedClock ? { fixedClock } : {}),
  ...(config.supabaseSecretKey
    ? {
        attachments: supabaseStorage({
          supabaseUrl: config.supabaseUrl,
          secretKey: config.supabaseSecretKey,
        }),
      }
    : {}),
});
if (!config.supabaseSecretKey)
  console.warn('SUPABASE_SECRET_KEY is unset: image Attachments are off');

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(
    `backend on :${info.port}, ${fixedClock ? `fixed Clock ${clock.now().toISOString()}` : 'system Clock'}`,
  );
});

const shutdown = async () => {
  server.close();
  await boss.stop({ graceful: true, close: true, timeout: 10_000 });
  await pool.end();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
