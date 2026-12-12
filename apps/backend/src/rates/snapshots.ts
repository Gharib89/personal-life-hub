import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { RateTable } from './rates.ts';

/** BR-13: a rate is stale 26 hours after it was retrieved, a day's fetch plus two hours' grace. */
const STALE_AFTER_MS = 26 * 60 * 60 * 1000;

/** How many UTC days of snapshots reach a device, the newest included: History's five, the previous close and one missed fetch. */
const SYNC_DAYS = 7;

/**
 * Marks the snapshots of the `SYNC_DAYS` UTC days ending on `now`'s day as the ones the rates stream
 * syncs, and every older one as not, so an old snapshot leaves each device. PowerSync cannot filter a
 * stream on the time, so this flag is the bound (powersync/sync-config.yaml).
 */
export async function markSyncWindow(
  db: pg.Pool | pg.PoolClient,
  now: Date,
): Promise<void> {
  await db.query(
    `update rate_snapshots
     set in_sync_window = (day >= ($1::timestamptz at time zone 'UTC')::date - $2::int)
     where in_sync_window is distinct from (day >= ($1::timestamptz at time zone 'UTC')::date - $2::int)`,
    [now, SYNC_DAYS - 1],
  );
}

/**
 * Stores `table` as the snapshot of `retrievedAt`'s UTC day, stale 26 hours after it. A day
 * already stored is replaced when `replace` is set (a second fetch that day) and kept otherwise
 * (the seed's backfill never overwrites a fetched day). The caller marks the sync window after.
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
