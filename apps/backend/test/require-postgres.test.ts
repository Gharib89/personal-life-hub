import { describe, expect, it } from 'vitest';
import { requirePostgres } from './support/require-postgres.ts';

describe('requirePostgres', () => {
  it('fails naming pnpm db:start when nothing answers', async () => {
    await expect(
      requirePostgres('postgresql://postgres:postgres@127.0.0.1:1/postgres'),
    ).rejects.toThrow(
      /^Postgres is not reachable at 127\.0\.0\.1:1: run `pnpm db:start`/,
    );
  });
});
