import type pg from 'pg';
import type { Clock } from '../clock/clock.ts';
import type { Jobs } from '../jobs.ts';

const KIND = 'ai-interactions-lapse';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Registers the daily job that removes every AI Interaction more than 90 days old by
 * the Clock, and schedules its first run now unless one is already queued (a restart).
 * Each run schedules the next one a day after its own due time, skipping days the
 * Clock has already passed, unless another run is already queued: a run killed by a
 * restart is retried beside the one startup queued, and this folds the two back into one.
 * The fold assumes one worker runs these jobs one at a time, as jobs.ts's worker does; a
 * queued retry that finally fails leaves no chain until the next startup queues one.
 */
export async function registerAiLapse(
  jobs: Jobs,
  pool: pg.Pool,
  clock: Clock,
): Promise<void> {
  await jobs.register(KIND, async (payload) => {
    const now = clock.now();
    await pool.query(
      "delete from ai_interactions where created_at < $1::timestamptz - interval '90 days'",
      [now],
    );
    if ((await jobs.pending(KIND)) > 0) return;
    let next =
      new Date((payload as { dueAt: string }).dueAt).getTime() + DAY_MS;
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
