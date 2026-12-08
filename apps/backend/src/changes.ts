import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import {
  isUuid,
  validBaseCurrency,
  validCountry,
  validCountryCode,
  validDisplayName,
  validFirstDayOfWeek,
  validHijriAdjustment,
  validLanguage,
  validLatitude,
  validLayoutItems,
  validLocationName,
  validLongitude,
  validModuleSettings,
  validPlace,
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
  | 'missing_field'
  | 'not_found'
  | 'invalid_display_name'
  | 'invalid_time_zone'
  | 'invalid_first_day_of_week'
  | 'invalid_temperature_unit'
  | 'invalid_base_currency'
  | 'invalid_ai_enabled'
  | 'invalid_language'
  | 'invalid_hijri_display'
  | 'invalid_hijri_adjustment'
  | 'invalid_enabled'
  | 'invalid_module_settings'
  | 'invalid_layout'
  | 'invalid_default_location'
  | 'invalid_location_name'
  | 'invalid_place'
  | 'invalid_country'
  | 'invalid_country_code'
  | 'invalid_latitude'
  | 'invalid_longitude';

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
  // A jsonb column takes its value as JSON text: pg would send a JS array as a Postgres array.
  json?: true;
  // Null is a value of its own here, stored without the check.
  nullable?: true;
  // The value is the id of one of the User's own rows in this table.
  ownRowOf?: string;
};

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
  // Never back to null: once a User has a Saved Location, exactly one is the Default (ADR 0003).
  {
    name: 'default_location_id',
    check: (v) => (isUuid(v) ? v.toLowerCase() : null),
    reason: 'invalid_default_location',
    ownRowOf: 'saved_locations',
  },
];

type TableRule = {
  columns: Column[];
  owner: 'id' | 'user_id';
  // A device may insert rows (PowerSync's PUT), each carrying every column that is not nullable.
  insert?: true;
  // What else a new row changes, in the same transaction.
  inserted?: (
    client: pg.PoolClient,
    id: string,
    userId: string,
    now: Date,
  ) => Promise<unknown>;
};

// The tables a device may PATCH. Preferences is keyed by the User's own id; every other row names its
// owner in `user_id`. A Module row's key and a Layout's platform are fixed at provisioning.
const tables: Record<string, TableRule> = {
  preferences: { columns: preferenceColumns, owner: 'id' },
  saved_locations: {
    owner: 'user_id',
    insert: true,
    // The first Saved Location becomes the Default Location (ADR 0003). The version stays: no device made this
    // change, so a Preferences change the device queued against its own copy still applies, and loses nothing,
    // since a device that sets the Default itself means to replace this one.
    inserted: (client, id, userId, now) =>
      client.query(
        `update preferences set default_location_id = $1, updated_at = $2
         where id = $3 and default_location_id is null`,
        [id, now, userId],
      ),
    columns: [
      {
        name: 'name',
        check: validLocationName,
        reason: 'invalid_location_name',
      },
      { name: 'place', check: validPlace, reason: 'invalid_place' },
      {
        name: 'country',
        check: validCountry,
        reason: 'invalid_country',
        nullable: true,
      },
      {
        name: 'country_code',
        check: validCountryCode,
        reason: 'invalid_country_code',
        nullable: true,
      },
      { name: 'latitude', check: validLatitude, reason: 'invalid_latitude' },
      { name: 'longitude', check: validLongitude, reason: 'invalid_longitude' },
      { name: 'time_zone', check: validTimeZone, reason: 'invalid_time_zone' },
    ],
  },
  modules: {
    owner: 'user_id',
    columns: [
      { name: 'enabled', check: validSwitch, reason: 'invalid_enabled' },
      {
        name: 'settings',
        check: validModuleSettings,
        reason: 'invalid_module_settings',
        json: true,
      },
    ],
  },
  layouts: {
    owner: 'user_id',
    columns: [
      {
        name: 'items',
        check: validLayoutItems,
        reason: 'invalid_layout',
        json: true,
      },
    ],
  },
};

export async function applyChange(
  pool: pg.Pool,
  clock: Clock,
  userId: string,
  input: unknown,
): Promise<ChangeResult> {
  if (typeof input !== 'object' || input === null || Array.isArray(input))
    return reject('malformed_request');
  const change = input as Record<string, unknown>;

  const table =
    typeof change.table === 'string' && Object.hasOwn(tables, change.table)
      ? change.table
      : undefined;
  if (!table) return reject('unsupported_table');
  const rule = tables[table]!;
  const { columns, owner } = rule;
  const inserting = change.op === 'PUT' && rule.insert === true;
  if (change.op !== 'PATCH' && !inserting) return reject('unsupported_op');
  if (
    !isUuid(change.id) ||
    (owner === 'id' && change.id.toLowerCase() !== userId)
  )
    return reject('not_your_row');
  const id = change.id.toLowerCase();
  // An insert has no version to have been made against.
  const base = change.baseVersion;
  if (
    !inserting &&
    (typeof base !== 'number' || !Number.isInteger(base) || base < 1)
  )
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
  // An inserted row carries its owner, as the device wrote it locally: it can only be this User.
  const { user_id: rowOwner, ...fields } = data as Record<string, unknown>;
  if (inserting && rowOwner !== undefined && rowOwner !== userId)
    return reject('not_your_row');
  const entries = Object.entries(inserting ? fields : data);
  if (entries.length === 0) return reject('no_changes');

  const names: string[] = [];
  const params: unknown[] = [];
  const ownRows: { table: string; id: unknown; reason: RejectionReason }[] = [];
  for (const [key, value] of entries) {
    const column = columns.find((c) => c.name === key);
    if (!column) return reject('unknown_field');
    const keepNull = value === null && column.nullable === true;
    const checked = keepNull ? null : column.check(value);
    if (checked === null && !keepNull) return reject(column.reason);
    if (column.ownRowOf)
      ownRows.push({
        table: column.ownRowOf,
        id: checked,
        reason: column.reason,
      });
    params.push(column.json ? JSON.stringify(checked) : checked);
    names.push(column.name);
  }
  if (inserting && columns.some((c) => !c.nullable && !names.includes(c.name)))
    return reject('missing_field');

  if (inserting)
    return withTransaction(pool, (client) =>
      insertRow(client, clock, userId, table, id, names, params, changeId),
    );

  const sets = names.map((name, i) => `${name} = $${i + 1}`);
  return withTransaction(pool, async (client): Promise<ChangeResult> => {
    const found = await client.query(
      `select version, ${owner} as owner from ${table} where id = $1 for update`,
      [id],
    );
    const row = found.rows[0] as { version: number; owner: string } | undefined;
    if (!row) return reject('not_found');
    if (row.owner !== userId) return reject('not_your_row');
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
    for (const own of ownRows) {
      const mine = await client.query(
        `select 1 from ${own.table} where id = $1 and user_id = $2`,
        [own.id, userId],
      );
      if (mine.rowCount === 0) return reject(own.reason);
    }
    const version = row.version + 1;
    params.push(version, clock.now(), id);
    await client.query(
      `update ${table} set ${sets.join(', ')}, version = $${params.length - 2}, updated_at = $${params.length - 1}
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

// A device's new row, at version 1. Sent again after it was applied, it is answered as applied with the
// row's version and writes nothing; an id another User's row holds is not this User's to take.
async function insertRow(
  client: pg.PoolClient,
  clock: Clock,
  userId: string,
  table: string,
  id: string,
  names: string[],
  params: unknown[],
  changeId: string | undefined,
): Promise<ChangeResult> {
  const found = await client.query(
    `select version, user_id from ${table} where id = $1 for update`,
    [id],
  );
  const row = found.rows[0] as { version: number; user_id: string } | undefined;
  if (row)
    return row.user_id === userId
      ? { status: 200, body: { outcome: 'applied', version: row.version } }
      : reject('not_your_row');
  const now = clock.now();
  const values = [id, userId, ...params];
  await client.query(
    `insert into ${table} (id, user_id, ${names.join(', ')}, version, updated_at)
     values (${values.map((_, i) => `$${i + 1}`).join(', ')}, 1, $${values.length + 1})`,
    [...values, now],
  );
  await tables[table]!.inserted?.(client, id, userId, now);
  if (changeId !== undefined)
    await client.query(
      'insert into applied_changes (user_id, change_id, version) values ($1, $2, $3)',
      [userId, changeId, 1],
    );
  return { status: 200, body: { outcome: 'applied', version: 1 } };
}
