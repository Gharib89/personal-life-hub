import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { RateTable } from './rates.ts';

/** BR-13: a rate is stale 26 hours after it was retrieved, a day's fetch plus two hours' grace. */
const STALE_AFTER_MS = 26 * 60 * 60 * 1000;

/**
 * Stores `table` as the snapshot of `retrievedAt`'s UTC day, stale 26 hours after it. A day
 * already stored is replaced when `replace` is set (a second fetch that day) and kept otherwise
 * (the seed's backfill never overwrites a fetched day).
 */
export async function storeSnapshot(
  db: pg.Pool | pg.PoolClient,
  table: RateTable,
  retrievedAt: Date,
  { replace }: { replace: boolean },
): Promise<void> {
  await db.query(
    `insert into rate_snapshots (id, day, base, rates, retrieved_at, stale_after)
     values ($1, ($2::timestamptz at time zone 'UTC')::date, $3, $4, $2, $5)
     on conflict (day) do ${
       replace
         ? `update set base = excluded.base, rates = excluded.rates,
              retrieved_at = excluded.retrieved_at, stale_after = excluded.stale_after`
         : 'nothing'
     }`,
    [
      randomUUID(),
      retrievedAt,
      table.base,
      table.rates,
      new Date(retrievedAt.getTime() + STALE_AFTER_MS),
    ],
  );
}
