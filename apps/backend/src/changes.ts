import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import {
  isUuid,
  validBaseCurrency,
  validDisplayName,
  validFirstDayOfWeek,
  validHijriAdjustment,
  validLanguage,
  validSwitch,
  validTemperatureUnit,
  validTimeZone,
} from './validation.ts';

export type RejectionReason =
  | 'malformed_request'
  | 'unsupported_table'
  | 'unsupported_op'
  | 'not_your_row'
  | 'missing_base_version'
  | 'no_changes'
  | 'unknown_field'
  | 'not_found'
  | 'invalid_display_name'
  | 'invalid_time_zone'
  | 'invalid_first_day_of_week'
  | 'invalid_temperature_unit'
  | 'invalid_base_currency'
  | 'invalid_ai_enabled'
  | 'invalid_language'
  | 'invalid_hijri_display'
  | 'invalid_hijri_adjustment';

// The write API's three answers (ADR 0010). A transient fault is none of them:
// it is thrown, and the HTTP layer turns it into a 5xx.
export type ChangeResult =
  | { status: 200; body: { outcome: 'applied'; version: number } }
  | { status: 409; body: { outcome: 'sync_conflict'; currentVersion: number } }
  | { status: 422; body: { outcome: 'rejected'; reason: RejectionReason } };

const reject = (reason: RejectionReason): ChangeResult => ({
  status: 422,
  body: { outcome: 'rejected', reason },
});

type Column = {
  name: string;
  check: (v: unknown) => unknown;
  reason: RejectionReason;
};

// Only Preferences PATCH is supported; other tables and ops are rejected.
// Data keys are the column names PowerSync uploads.
const preferenceColumns: Column[] = [
  {
    name: 'display_name',
    check: validDisplayName,
    reason: 'invalid_display_name',
  },
  { name: 'time_zone', check: validTimeZone, reason: 'invalid_time_zone' },
  {
    name: 'first_day_of_week',
    check: validFirstDayOfWeek,
    reason: 'invalid_first_day_of_week',
  },
  {
    name: 'temperature_unit',
    check: validTemperatureUnit,
    reason: 'invalid_temperature_unit',
  },
  {
    name: 'base_currency',
    check: validBaseCurrency,
    reason: 'invalid_base_currency',
  },
  { name: 'ai_enabled', check: validSwitch, reason: 'invalid_ai_enabled' },
  { name: 'language', check: validLanguage, reason: 'invalid_language' },
  {
    name: 'hijri_display',
    check: validSwitch,
    reason: 'invalid_hijri_display',
  },
  {
    name: 'hijri_adjustment',
    check: validHijriAdjustment,
    reason: 'invalid_hijri_adjustment',
  },
];

export async function applyChange(
  pool: pg.Pool,
  clock: Clock,
  userId: string,
  input: unknown,
): Promise<ChangeResult> {
  if (typeof input !== 'object' || input === null || Array.isArray(input))
    return reject('malformed_request');
  const change = input as Record<string, unknown>;

  if (change.table !== 'preferences') return reject('unsupported_table');
  if (change.op !== 'PATCH') return reject('unsupported_op');
  if (!isUuid(change.id) || change.id.toLowerCase() !== userId)
    return reject('not_your_row');
  const base = change.baseVersion;
  if (typeof base !== 'number' || !Number.isInteger(base) || base < 1)
    return reject('missing_base_version');
  // Optional while older app builds, which send none, are in the field.
  const changeId = change.changeId;
  if (
    changeId !== undefined &&
    (typeof changeId !== 'string' ||
      changeId.length === 0 ||
      changeId.length > 200)
  )
    return reject('malformed_request');

  const data = change.data;
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return reject('malformed_request');
  const entries = Object.entries(data);
  if (entries.length === 0) return reject('no_changes');

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [key, value] of entries) {
    const column = preferenceColumns.find((c) => c.name === key);
    if (!column) return reject('unknown_field');
    const checked = column.check(value);
    if (checked === null) return reject(column.reason);
    params.push(checked);
    sets.push(`${column.name} = $${params.length}`);
  }

  return withTransaction(pool, async (client): Promise<ChangeResult> => {
    const found = await client.query(
      'select version from preferences where id = $1 for update',
      [userId],
    );
    const row = found.rows[0] as { version: number } | undefined;
    if (!row) return reject('not_found');
    // A change re-sent after it was applied (the app died before PowerSync marked it uploaded) still
    // carries its old base: answer it as applied, whatever the row's version is now (ADR 0010).
    if (changeId !== undefined) {
      const applied = await client.query(
        'select version from applied_changes where user_id = $1 and change_id = $2',
        [userId, changeId],
      );
      const recorded = applied.rows[0] as { version: number } | undefined;
      if (recorded)
        return {
          status: 200,
          body: { outcome: 'applied', version: recorded.version },
        };
    }
    if (row.version !== base) {
      return {
        status: 409,
        body: { outcome: 'sync_conflict', currentVersion: row.version },
      };
    }
    const version = row.version + 1;
    params.push(version, clock.now(), userId);
    await client.query(
      `update preferences set ${sets.join(', ')}, version = $${params.length - 2}, updated_at = $${params.length - 1}
       where id = $${params.length}`,
      params,
    );
    if (changeId !== undefined)
      await client.query(
        'insert into applied_changes (user_id, change_id, version) values ($1, $2, $3)',
        [userId, changeId, version],
      );
    return { status: 200, body: { outcome: 'applied', version } };
  });
}
