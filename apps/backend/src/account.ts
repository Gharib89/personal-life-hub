import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import { validTimeZone } from './validation.ts';

/** The Preferences a new User starts with, apart from the ids and timestamps. */
export type NewPreferences = {
  displayName: string;
  timeZone: string;
  firstDayOfWeek: number;
  temperatureUnit: 'celsius' | 'fahrenheit';
  baseCurrency: string;
  aiEnabled: boolean;
};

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
  return withTransaction(pool, (client) =>
    provisionUser(client, now, userId, {
      displayName: '',
      timeZone,
      firstDayOfWeek: 1,
      temperatureUnit: 'celsius',
      baseCurrency: 'USD',
      aiEnabled: false, // AI is off until the User turns it on (BR-22).
    }),
  );
}

/**
 * Creates the User with these Preferences, one Local Calendar and one Local Task List,
 * inside the caller's transaction, unless the User already exists: then nothing changes.
 */
export async function provisionUser(
  client: pg.PoolClient,
  now: Date,
  userId: string,
  prefs: NewPreferences,
): Promise<{ created: boolean }> {
  const inserted = await client.query(
    'insert into users (id, created_at) values ($1, $2) on conflict (id) do nothing',
    [userId, now],
  );
  const created = (inserted.rowCount ?? 0) > 0;
  if (created) {
    await client.query(
      `insert into preferences
         (id, display_name, time_zone, first_day_of_week, temperature_unit, base_currency, ai_enabled, version, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, 1, $8)`,
      [
        userId,
        prefs.displayName,
        prefs.timeZone,
        prefs.firstDayOfWeek,
        prefs.temperatureUnit,
        prefs.baseCurrency,
        prefs.aiEnabled,
        now,
      ],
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
  return { created };
}
