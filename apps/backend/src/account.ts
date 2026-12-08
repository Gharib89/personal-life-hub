import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import {
  MODULES,
  PLATFORMS,
  validLanguage,
  validTimeZone,
} from './validation.ts';

/** The Preferences a new User starts with, apart from the ids and timestamps. */
export type NewPreferences = {
  displayName: string;
  timeZone: string;
  firstDayOfWeek: number;
  temperatureUnit: 'celsius' | 'fahrenheit';
  baseCurrency: string;
  aiEnabled: boolean;
  language: 'en' | 'ar';
  hijriDisplay: boolean;
};

// Provisioning is idempotent: the first call for a User creates the User, default
// Preferences, one Local Calendar and one Local Task List in one transaction; later
// calls change nothing. Timestamps come from the Clock, never from the database.
export async function provisionAccount(
  pool: pg.Pool,
  clock: Clock,
  userId: string,
  deviceTimeZone: unknown,
  deviceLanguage: unknown,
): Promise<{ created: boolean }> {
  const now = clock.now();
  const timeZone = validTimeZone(deviceTimeZone) ?? 'UTC';
  // The language the app was showing at sign-up, so the first sync keeps it rather than switching it.
  const language = validLanguage(deviceLanguage) ?? 'en';
  return withTransaction(pool, (client) =>
    provisionUser(client, now, userId, {
      displayName: '',
      timeZone,
      firstDayOfWeek: 1,
      temperatureUnit: 'celsius',
      baseCurrency: 'USD',
      aiEnabled: false, // AI is off until the User turns it on (BR-22).
      language,
      hijriDisplay: false,
    }),
  );
}

/**
 * Creates the User with these Preferences, one Local Calendar, one Local Task List, every
 * Module and a Layout per platform, inside the caller's transaction, unless the User already exists: then nothing changes.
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
         (id, display_name, time_zone, first_day_of_week, temperature_unit, base_currency, ai_enabled,
          language, hijri_display, hijri_adjustment, version, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, 1, $10)`,
      [
        userId,
        prefs.displayName,
        prefs.timeZone,
        prefs.firstDayOfWeek,
        prefs.temperatureUnit,
        prefs.baseCurrency,
        prefs.aiEnabled,
        prefs.language,
        prefs.hijriDisplay,
        now,
      ],
    );
    await client.query(
      `insert into calendars (id, user_id, name, source, version, created_at)
       values ($1, $2, 'Calendar', 'local', 1, $3)`,
      [randomUUID(), userId, now],
    );
    // The Local Task List starts as the Default Task List.
    const taskListId = randomUUID();
    await client.query(
      `insert into task_lists (id, user_id, name, source, version, created_at, updated_at)
       values ($1, $2, 'Tasks', 'local', 1, $3, $3)`,
      [taskListId, userId, now],
    );
    await client.query(
      'update preferences set default_task_list_id = $1 where id = $2',
      [taskListId, userId],
    );
    // Every Module starts enabled with no settings, and each platform's Layout starts empty, which
    // shows the enabled Modules in their default order and sizes (BR-02, ADR 0015).
    for (const module of MODULES)
      await client.query(
        `insert into modules (id, user_id, module, enabled, settings, version, updated_at)
         values ($1, $2, $3, true, '{}', 1, $4)`,
        [randomUUID(), userId, module, now],
      );
    for (const platform of PLATFORMS)
      await client.query(
        `insert into layouts (id, user_id, platform, items, version, updated_at)
         values ($1, $2, $3, '[]', 1, $4)`,
        [randomUUID(), userId, platform, now],
      );
  }
  return { created };
}
