// The demo seed's command line (docs/runbook.md):
//   node src/seed-cli.ts seed                         seed the persona, if not seeded yet
//   node src/seed-cli.ts reset --confirm <word>       delete the persona's rows and reseed
// Reads DATABASE_URL and HUB_CLOCK_FIXED_AT as the backend does, plus SUPABASE_URL,
// SUPABASE_SECRET_KEY and HUB_PERSONA_PASSWORD to make sure the persona can sign in.
import { parseArgs } from 'node:util';
import pg from 'pg';
import { FixedClock } from './clock/adapters/fixed-clock.ts';
import { SystemClock } from './clock/adapters/system-clock.ts';
import { loadConfig } from './config.ts';
import { ensurePersonaSignIn, resetSeed, seed, seedDay } from './seed.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { confirm: { type: 'string' } },
});
const command = positionals[0];
if (command !== 'seed' && command !== 'reset') {
  console.error('usage: seed-cli.ts seed | reset --confirm <word>');
  process.exit(2);
}

const secretKey = process.env.SUPABASE_SECRET_KEY;
const password = process.env.HUB_PERSONA_PASSWORD;
if (!secretKey || !password) {
  console.error(
    'SUPABASE_SECRET_KEY and HUB_PERSONA_PASSWORD are required, so the persona can sign in',
  );
  process.exit(2);
}

const config = loadConfig(process.env);
const clock = config.fixedClockAt
  ? new FixedClock(config.fixedClockAt)
  : new SystemClock();
const pool = new pg.Pool({ connectionString: config.databaseUrl });
try {
  if (command === 'reset') await resetSeed(pool, clock, values.confirm);
  else await seed(pool, clock);
  const signIn = await ensurePersonaSignIn({
    supabaseUrl: process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321',
    secretKey,
    password,
  });
  console.log(
    `${command === 'reset' ? 'reset and reseeded' : 'seeded'} the Cairo persona for ${seedDay(clock).today}; sign-in ${signIn}`,
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
