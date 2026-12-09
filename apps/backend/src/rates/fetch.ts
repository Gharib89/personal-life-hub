import type pg from 'pg';
import type { Clock } from '../clock/clock.ts';
import type { Jobs } from '../jobs.ts';
import type { RatesSource } from './rates.ts';
import { storeSnapshot } from './snapshots.ts';

const KIND = 'rates-fetch';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Registers the daily job that fetches the rate table and stores it as the snapshot of the
 * Clock's UTC day, replacing one already fetched that day, and schedules its first run now
 * unless one is already queued (a restart). A failed fetch stores nothing, so the last
 * snapshot stays and goes stale on its own time (BR-14), and is tried again an hour later;
 * a success schedules the next run a day after its own due time. As in ai/lapse.ts, a run
 * finding another already queued schedules none, folding a restart's second chain into one.
 */
export async function registerRatesFetch(
  jobs: Jobs,
  pool: pg.Pool,
  clock: Clock,
  source: RatesSource,
): Promise<void> {
  await jobs.register(KIND, async (payload) => {
    const result = await source.latest();
    const now = clock.now();
    if (result.outcome === 'ok')
      await storeSnapshot(pool, result.value, now, { replace: true });
    else console.error('rates', result.reason);

    if ((await jobs.pending(KIND)) > 0) return;
    const dueAt = new Date((payload as { dueAt: string }).dueAt).getTime();
    let next =
      result.outcome === 'ok' ? dueAt + DAY_MS : now.getTime() + HOUR_MS;
    while (next <= now.getTime()) next += DAY_MS;
    await jobs.schedule(KIND, new Date(next), {
      dueAt: new Date(next).toISOString(),
    });
  });
  if ((await jobs.pending(KIND)) === 0) {
    const now = clock.now();
    await jobs.schedule(KIND, now, { dueAt: now.toISOString() });
  }
}
