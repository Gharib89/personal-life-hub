import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { validTimeZone } from './validation.ts';

// Provisioning is idempotent: the first call for a User creates the User, default
// Preferences, one Local Calendar and one Local Task List in one transaction; later
// calls change nothing. Timestamps come from the Clock, never from the database.
export async function provisionAccount(
  pool: pg.Pool,
  clock: Clock,
  userId: string,
  deviceTimeZone: unknown,
): Promise<{ created: boolean }> {
  const now = clock.now();
  const timeZone = validTimeZone(deviceTimeZone) ?? 'UTC';
  const client = await pool.connect();
  try {
    await client.query('begin');
    const inserted = await client.query(
      'insert into users (id, created_at) values ($1, $2) on conflict (id) do nothing',
      [userId, now],
    );
    const created = (inserted.rowCount ?? 0) > 0;
    if (created) {
      await client.query(
        `insert into preferences
           (id, display_name, time_zone, first_day_of_week, temperature_unit, base_currency, version, updated_at)
         values ($1, '', $2, 1, 'celsius', 'USD', 1, $3)`,
        [userId, timeZone, now],
      );
      await client.query(
        `insert into calendars (id, user_id, name, source, version, created_at)
         values ($1, $2, 'Calendar', 'local', 1, $3)`,
        [randomUUID(), userId, now],
      );
      await client.query(
        `insert into task_lists (id, user_id, name, source, version, created_at)
         values ($1, $2, 'Tasks', 'local', 1, $3)`,
        [randomUUID(), userId, now],
      );
    }
    await client.query('commit');
    return { created };
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
