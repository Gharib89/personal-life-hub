// The daily keep-alive's command line (docs/runbook.md, Keep-alive), run by
// .github/workflows/keep-alive.yml:
//   node src/keep-alive-cli.ts
// Reads SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, POWERSYNC_URL and
// HUB_KEEPALIVE_PASSWORD, the service User's password. Exits 1 when any step fails.
import { keepAlive } from './keep-alive.ts';

const names = [
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'POWERSYNC_URL',
  'HUB_KEEPALIVE_PASSWORD',
] as const;
const missing = names.filter((n) => !process.env[n]);
if (missing.length > 0) {
  console.error(`missing: ${missing.join(', ')}`);
  process.exit(2);
}
const env = process.env as Record<(typeof names)[number], string>;

try {
  const { lastOpId } = await keepAlive({
    supabaseUrl: env.SUPABASE_URL,
    publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
    secretKey: env.SUPABASE_SECRET_KEY,
    password: env.HUB_KEEPALIVE_PASSWORD,
    powersyncUrl: env.POWERSYNC_URL,
  });
  console.log(
    `keep-alive: signed in, called Supabase, synced to op ${lastOpId}`,
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
