import pg from 'pg';
import { adminUrl } from './db.ts';

// Vitest globalSetup: the backend tests need Postgres, so an unreachable one
// fails the run once, naming the fix, rather than every test mid-gate.
export async function requirePostgres(url: string): Promise<void> {
  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 5_000,
  });
  try {
    await client.connect();
  } catch (e) {
    const { hostname, port } = new URL(url);
    throw new Error(
      `Postgres is not reachable at ${hostname}:${port}: run \`pnpm db:start\` first (${(e as Error).message})`,
    );
  }
  await client.end();
}

// Printed and exited rather than thrown, so the message is the first line
// after Vitest's own RUN banner instead of sitting under its "Unhandled
// Errors" header.
export default async () => {
  try {
    await requirePostgres(adminUrl);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
};
