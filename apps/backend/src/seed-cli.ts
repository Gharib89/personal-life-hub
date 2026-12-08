// The demo seed's command line (docs/runbook.md):
//   node src/seed-cli.ts seed                         seed the persona, if not seeded yet
//   node src/seed-cli.ts reset --confirm <word>       delete the persona's rows and reseed
// Reads DATABASE_URL and HUB_CLOCK_FIXED_AT as the backend does, plus SUPABASE_URL,
// SUPABASE_SECRET_KEY and HUB_PERSONA_PASSWORD to make sure the persona can sign in and its
// image Attachment is in Storage.
import { parseArgs } from 'node:util';
import pg from 'pg';
import { FixedClock } from './clock/adapters/fixed-clock.ts';
import { SystemClock } from './clock/adapters/system-clock.ts';
import { loadConfig } from './config.ts';
import {
  ensurePersonaSignIn,
  resetSeed,
  seed,
  seedDay,
  uploadSeedImage,
} from './seed.ts';
import { supabaseStorage } from './storage/adapters/supabase-storage.ts';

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
    supabaseUrl: config.supabaseUrl,
    secretKey,
    password,
  });
  await uploadSeedImage(
    supabaseStorage({ supabaseUrl: config.supabaseUrl, secretKey }),
  );
  console.log(
    `${command === 'reset' ? 'reset and reseeded' : 'seeded'} the Cairo persona for ${seedDay(clock).today}; sign-in ${signIn}`,
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
