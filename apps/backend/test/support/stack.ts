import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from 'jose';
import type { JWK } from 'jose';
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { createAssistant } from '../../src/ai/assistant.ts';
import type { Assistant } from '../../src/ai/assistant.ts';
import { createApp } from '../../src/app.ts';
import { createJwtVerifier } from '../../src/auth.ts';
import { FixedClock } from '../../src/clock/adapters/fixed-clock.ts';
import { loadConfig } from '../../src/config.ts';
import { createJobs } from '../../src/jobs.ts';
import type { Jobs } from '../../src/jobs.ts';
import { createTestDatabase } from './db.ts';
import { MemoryStore } from './memory-store.ts';
import { ScriptedAi } from './scripted-ai.ts';
import type { TestDatabase } from './db.ts';

export const ISSUER = 'http://localhost:54321/auth/v1';
export const START = '2026-12-03T07:00:00.000Z';

export type Stack = {
  app: ReturnType<typeof createApp>;
  pool: pg.Pool;
  clock: FixedClock;
  jobs: Jobs;
  // The AI port's scripted fake, and the assistant every AI feature calls through it.
  ai: ScriptedAi;
  assistant: Assistant;
  // The Attachment store port's fake.
  store: MemoryStore;
  db: TestDatabase;
  token: (
    sub: string,
    overrides?: { issuer?: string; audience?: string },
  ) => Promise<string>;
  tokenSignedByStranger: (sub: string) => Promise<string>;
  call: (
    method: string,
    path: string,
    body?: unknown,
    token?: string,
  ) => Promise<Response>;
  close: () => Promise<void>;
};

// A real throwaway Postgres, a local JWKS in place of Supabase's, and a fixed Clock.
export async function createStack(
  // attachmentStore false: the backend runs with no store, as one without SUPABASE_SECRET_KEY does.
  opts: { corsOrigins?: string[]; attachmentStore?: false } = {},
): Promise<Stack> {
  const db = await createTestDatabase();
  const pool = new pg.Pool({ connectionString: db.url });
  const clock = new FixedClock(new Date(START));

  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const jwk: JWK = {
    ...(await exportJWK(publicKey)),
    kid: 'test-key',
    alg: 'ES256',
    use: 'sig',
  };
  const verifier = createJwtVerifier({
    keys: createLocalJWKSet({ keys: [jwk] }),
    issuer: ISSUER,
  });

  const boss = new PgBoss({ connectionString: db.url });
  boss.on('error', (err) => console.error('pg-boss', err));
  await boss.start();
  const jobs = createJobs({ boss, clock, deferred: false });

  const ai = new ScriptedAi();
  const assistant = createAssistant({ pool, clock, ai });

  const store = new MemoryStore();
  const app = createApp({
    clock,
    pool,
    verifier,
    jobs,
    fixedClock: clock,
    corsOrigins: opts.corsOrigins ?? loadConfig({}).corsOrigins,
    ...(opts.attachmentStore === false ? {} : { attachments: store }),
  });

  const sign =
    (key: CryptoKey) =>
    async (sub: string, o: { issuer?: string; audience?: string } = {}) =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
        .setSubject(sub)
        .setIssuer(o.issuer ?? ISSUER)
        .setAudience(o.audience ?? 'authenticated')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(key);

  const stranger = await generateKeyPair('ES256');

  return {
    app,
    pool,
    clock,
    jobs,
    ai,
    assistant,
    store,
    db,
    token: sign(privateKey),
    tokenSignedByStranger: (sub) => sign(stranger.privateKey)(sub),
    call: (method, path, body, token) =>
      Promise.resolve(
        app.request(path, {
          method,
          headers: {
            'content-type': 'application/json',
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      ),
    close: async () => {
      await boss.stop({ graceful: false, close: true });
      await pool.end();
      await db.drop();
    },
  };
}
