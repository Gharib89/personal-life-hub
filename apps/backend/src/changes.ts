import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import { nextRecurrence } from './recurrence.ts';
import type { Recurrence } from './recurrence.ts';
import {
  isUuid,
  validBaseCurrency,
  validCountry,
  validCountryCode,
  validDate,
  validDisplayName,
  validFirstDayOfWeek,
  validHijriAdjustment,
  validInstant,
  validLanguage,
  validLatitude,
  validLayoutItems,
  validBody,
  validLocationName,
  validLongitude,
  validModuleSettings,
  validNoteTitle,
  validNotes,
  validPlace,
  validPosition,
  validPriority,
  validRecurrence,
  validRef,
  validSwitch,
  validTags,
  validTemperatureUnit,
  validTime,
  validTimeZone,
  validTitle,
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
  | 'already_exists'
  // The change breaks a rule between fields, such as a due time with no due date.
  | 'breaks_rule'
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
  | 'invalid_name'
  | 'invalid_position'
  | 'invalid_task_list'
  | 'invalid_task'
  | 'invalid_title'
  | 'invalid_notes'
  | 'invalid_due_date'
  | 'invalid_due_time'
  | 'invalid_priority'
  | 'invalid_recurrence'
  | 'invalid_completed_at'
  | 'invalid_completed'
  | 'invalid_folder'
  | 'invalid_body'
  | 'invalid_tags'
  | 'invalid_pinned'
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
  // null clears the column, unchecked.
  nullable?: true;
  // A create must carry it.
  required?: true;
  // It names a row of this table, which must be the User's own.
  ref?: 'task_lists' | 'tasks' | 'folders' | 'saved_locations';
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
  {
    name: 'default_task_list_id',
    check: validRef,
    reason: 'invalid_task_list',
    ref: 'task_lists',
  },
  // Never back to null: once a User has a Saved Location, exactly one is the Default (ADR 0003).
  {
    name: 'default_location_id',
    check: validRef,
    reason: 'invalid_default_location',
    ref: 'saved_locations',
  },
];

type TableSpec = {
  columns: Column[];
  owner: 'id' | 'user_id';
  // Present when a device may create rows (PowerSync's PUT): the values every new row takes.
  create?: Record<string, unknown>;
  // Present when a device may delete rows (PowerSync's DELETE). The delete is checked as a write is: the
  // User's own row, at the version it was made against.
  deletable?: true;
  // What else creating a row changes, in the same transaction.
  created?: (
    client: pg.PoolClient,
    id: string,
    userId: string,
    now: Date,
  ) => Promise<unknown>;
};

// The tables a device may write. Preferences is keyed by the User's own id; every other row names its
// owner in `user_id`. A Module row's key and a Layout's platform are fixed at provisioning.
const tables: Record<string, TableSpec> = {
  preferences: { columns: preferenceColumns, owner: 'id' },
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
  // A device creates only Local Task Lists; Synced ones come from a Connected Account.
  task_lists: {
    owner: 'user_id',
    create: { source: 'local' },
    columns: [
      {
        name: 'name',
        check: validTitle,
        reason: 'invalid_name',
        required: true,
      },
      { name: 'position', check: validPosition, reason: 'invalid_position' },
    ],
  },
  tasks: {
    owner: 'user_id',
    create: {},
    columns: [
      {
        name: 'task_list_id',
        check: validRef,
        reason: 'invalid_task_list',
        required: true,
        ref: 'task_lists',
      },
      {
        name: 'title',
        check: validTitle,
        reason: 'invalid_title',
        required: true,
      },
      { name: 'notes', check: validNotes, reason: 'invalid_notes' },
      {
        name: 'due_date',
        check: validDate,
        reason: 'invalid_due_date',
        nullable: true,
      },
      {
        name: 'due_time',
        check: validTime,
        reason: 'invalid_due_time',
        nullable: true,
      },
      { name: 'priority', check: validPriority, reason: 'invalid_priority' },
      {
        name: 'recurrence',
        check: validRecurrence,
        reason: 'invalid_recurrence',
        json: true,
        nullable: true,
      },
      {
        name: 'completed_at',
        check: validInstant,
        reason: 'invalid_completed_at',
        nullable: true,
      },
    ],
  },
  subtasks: {
    owner: 'user_id',
    create: {},
    deletable: true,
    columns: [
      {
        name: 'task_id',
        check: validRef,
        reason: 'invalid_task',
        required: true,
        ref: 'tasks',
      },
      {
        name: 'title',
        check: validTitle,
        reason: 'invalid_title',
        required: true,
      },
      { name: 'position', check: validPosition, reason: 'invalid_position' },
      { name: 'completed', check: validSwitch, reason: 'invalid_completed' },
    ],
  },
  // A Folder names no parent, so Folders are single-level.
  folders: {
    owner: 'user_id',
    create: {},
    columns: [
      {
        name: 'name',
        check: validTitle,
        reason: 'invalid_name',
        required: true,
      },
      { name: 'position', check: validPosition, reason: 'invalid_position' },
    ],
  },
  // Attachments are not here: the backend creates their rows with the image (attachments.ts).
  notes: {
    owner: 'user_id',
    create: {},
    columns: [
      {
        name: 'title',
        check: validNoteTitle,
        reason: 'invalid_title',
        required: true,
      },
      { name: 'body', check: validBody, reason: 'invalid_body' },
      {
        name: 'folder_id',
        check: validRef,
        reason: 'invalid_folder',
        nullable: true,
        ref: 'folders',
      },
      { name: 'tags', check: validTags, reason: 'invalid_tags', json: true },
      { name: 'pinned', check: validSwitch, reason: 'invalid_pinned' },
    ],
  },
  saved_locations: {
    owner: 'user_id',
    create: {},
    // The first Saved Location becomes the Default Location (ADR 0003). The fill keeps the Preferences
    // version: no device made it, so a change queued against the device's copy still applies (ADR 0010).
    created: (client, id, userId, now) =>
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
        required: true,
      },
      {
        name: 'place',
        check: validPlace,
        reason: 'invalid_place',
        required: true,
      },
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
      {
        name: 'latitude',
        check: validLatitude,
        reason: 'invalid_latitude',
        required: true,
      },
      {
        name: 'longitude',
        check: validLongitude,
        reason: 'invalid_longitude',
        required: true,
      },
      {
        name: 'time_zone',
        check: validTimeZone,
        reason: 'invalid_time_zone',
        required: true,
      },
    ],
  },
};

// Postgres' check_violation: a rule between columns the per-field checks cannot see.
const CHECK_VIOLATION = '23514';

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
  const spec = tables[table]!;
  const { columns, owner } = spec;
  const creating = change.op === 'PUT' && spec.create !== undefined;
  const deleting = change.op === 'DELETE' && spec.deletable === true;
  if (change.op !== 'PATCH' && !creating && !deleting)
    return reject('unsupported_op');
  if (
    !isUuid(change.id) ||
    (owner === 'id' && change.id.toLowerCase() !== userId)
  )
    return reject('not_your_row');
  const id = change.id.toLowerCase();
  const base = change.baseVersion;
  if (
    !creating &&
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
  const entries = Object.entries(data);
  // A delete names no columns; any other change names at least one.
  if (deleting && entries.length > 0) return reject('unknown_field');
  if (!deleting && entries.length === 0) return reject('no_changes');

  const values: { column: Column; value: unknown }[] = [];
  for (const [key, value] of entries) {
    const column = columns.find((c) => c.name === key);
    if (!column) return reject('unknown_field');
    if (value === null && column.nullable) {
      values.push({ column, value: null });
      continue;
    }
    const checked = column.check(value);
    if (checked === null) return reject(column.reason);
    values.push({
      column,
      value: column.json ? JSON.stringify(checked) : checked,
    });
  }
  if (
    creating &&
    columns.some((c) => c.required && !values.some((v) => v.column === c))
  )
    return reject('missing_field');

  const now = clock.now();
  try {
    return await withTransaction(
      pool,
      async (client): Promise<ChangeResult> => {
        // The lock comes first, so a re-send racing its original waits for it to commit and then finds it
        // in applied_changes below, rather than reading the moved version as a Sync Conflict.
        const found = await client.query(
          `select version, ${owner} as owner from ${table} where id = $1 for update`,
          [id],
        );
        const row = found.rows[0] as
          { version: number; owner: string } | undefined;

        // A change re-sent after it was applied (the app died before PowerSync marked it uploaded) still
        // carries its old base: answer it as applied, whatever the row's version is now (ADR 0010). It runs
        // before the existence check, so a re-sent create is applied, not already_exists.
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

        if (creating && row) return reject('already_exists');
        if (!creating) {
          if (!row) return reject('not_found');
          if (row.owner !== userId) return reject('not_your_row');
          if (row.version !== base)
            return {
              status: 409,
              body: { outcome: 'sync_conflict', currentVersion: row.version },
            };
        }

        for (const { column, value } of values) {
          if (!column.ref || value === null) continue;
          const own = await client.query(
            `select 1 from ${column.ref} where id = $1 and user_id = $2`,
            [value, userId],
          );
          if (own.rowCount === 0) return reject(column.reason);
        }

        let version: number;
        if (creating) {
          version = 1;
          const fields: Record<string, unknown> = {
            id,
            user_id: userId,
            ...spec.create,
            ...Object.fromEntries(values.map((v) => [v.column.name, v.value])),
            version,
            created_at: now,
            updated_at: now,
          };
          const names = Object.keys(fields);
          await client.query(
            `insert into ${table} (${names.join(', ')})
           values (${names.map((_, i) => `$${i + 1}`).join(', ')})`,
            Object.values(fields),
          );
          await spec.created?.(client, id, userId, now);
        } else if (deleting) {
          // The version the delete would have given the row, recorded for a re-send's answer.
          version = row!.version + 1;
          await client.query(`delete from ${table} where id = $1`, [id]);
        } else {
          version = row!.version + 1;
          const params = values.map((v) => v.value);
          const sets = values.map((v, i) => `${v.column.name} = $${i + 1}`);
          params.push(version, now, id);
          await client.query(
            `update ${table} set ${sets.join(', ')}, version = $${params.length - 2}, updated_at = $${params.length - 1}
           where id = $${params.length}`,
            params,
          );
          if (table === 'tasks') await rollRecurringTask(client, now, id);
        }
        if (changeId !== undefined)
          await client.query(
            'insert into applied_changes (user_id, change_id, version) values ($1, $2, $3)',
            [userId, changeId, version],
          );
        return { status: 200, body: { outcome: 'applied', version } };
      },
    );
  } catch (err) {
    if ((err as { code?: unknown }).code === CHECK_VIOLATION)
      return reject('breaks_rule');
    throw err;
  }
}

/**
 * Once a completed Recurring Task has no next Task yet, creates it at the rule's next due date on the
 * same Task List, with the same Subtasks uncompleted (GLOSSARY: Recurring Task). Recording it in
 * next_task_id under the row lock is what makes it exactly one, however often the Task is completed.
 */
async function rollRecurringTask(
  client: pg.PoolClient,
  now: Date,
  id: string,
): Promise<void> {
  const { rows } = await client.query(
    `select user_id, task_list_id, title, notes, to_char(due_date, 'YYYY-MM-DD') as due_date,
            due_time, priority, recurrence, completed_at, next_task_id
     from tasks where id = $1`,
    [id],
  );
  const task = rows[0] as {
    user_id: string;
    task_list_id: string;
    title: string;
    notes: string;
    due_date: string | null;
    due_time: string | null;
    priority: string;
    recurrence: Recurrence | null;
    completed_at: Date | null;
    next_task_id: string | null;
  };
  if (
    !task.completed_at ||
    !task.recurrence ||
    !task.due_date ||
    task.next_task_id
  )
    return;
  const next = nextRecurrence(task.recurrence, task.due_date);
  if (!next) return;

  const nextId = randomUUID();
  await client.query(
    `insert into tasks (id, user_id, task_list_id, title, notes, due_date, due_time, priority,
                        recurrence, version, created_at, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, $10, $10)`,
    [
      nextId,
      task.user_id,
      task.task_list_id,
      task.title,
      task.notes,
      next.dueDate,
      task.due_time,
      task.priority,
      JSON.stringify(next.rule),
      now,
    ],
  );
  await client.query(
    `insert into subtasks (id, user_id, task_id, title, position, completed, version, created_at, updated_at)
     select gen_random_uuid(), user_id, $1, title, position, false, 1, $2, $2
     from subtasks where task_id = $3`,
    [nextId, now, id],
  );
  await client.query('update tasks set next_task_id = $1 where id = $2', [
    nextId,
    id,
  ]);
}
