import type { AbstractPowerSyncDatabase } from '@powersync/common';
import type { Database } from './schema';

type Columns<T extends keyof Database> = Partial<
  Omit<Database[T], 'id' | 'version'>
>;

/**
 * The one path for a local write: updates the row and bumps its local version in the same statement.
 * The bump matches the one the backend makes on applying the change, so a second write queued before the
 * download lands is made against this one, not against the same base (ADR 0010). The connector drops the
 * bumped version on upload. An empty `values`, or one that changes no column, writes nothing: the bump
 * alone would upload a change with no fields, which the backend rejects as `no_changes` without bumping
 * its version, so every later change queued against the local one would be a Sync Conflict (#160).
 */
export async function localWrite<T extends keyof Database>(
  db: AbstractPowerSyncDatabase,
  table: T,
  id: string,
  values: Columns<T>,
): Promise<void> {
  const entries = Object.entries(values);
  if (entries.length === 0) return;
  const set = entries.map(([column]) => `${column} = ?`).join(', ');
  const changed = entries.map(([column]) => `${column} IS NOT ?`).join(' OR ');
  const bound = entries.map(([, value]) => value);
  await db.execute(
    `UPDATE ${table} SET ${set}, version = version + 1 WHERE id = ? AND (${changed})`,
    [...bound, id, ...bound],
  );
}

/**
 * The one path for a local delete: removes the row, which uploads as a delete (PowerSync's DELETE) carrying the
 * version it was made against as its base, like a write (ADR 0010). The backend refuses it for a table whose spec
 * has not opted in to deletes.
 */
export async function localDelete(
  db: AbstractPowerSyncDatabase,
  table: keyof Database,
  id: string,
): Promise<void> {
  await db.execute(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

/**
 * A new row's id, a v4 uuid made by PowerSync's SQLite `uuid()`, so a create works offline on every
 * platform: Hermes has no `crypto.randomUUID`.
 */
export async function newId(db: AbstractPowerSyncDatabase): Promise<string> {
  return (await db.get<{ id: string }>('SELECT uuid() AS id')).id;
}

/**
 * The one path for a local create: inserts the row at version 1, the version the backend gives a created
 * row, so a later `localWrite` of it is made against that base. It uploads as a create (PowerSync's PUT)
 * with no base; the backend sets the owner and timestamps.
 */
export async function localCreate<T extends keyof Database>(
  db: AbstractPowerSyncDatabase,
  table: T,
  id: string,
  values: Columns<T>,
): Promise<void> {
  const columns = Object.keys(values);
  await db.execute(
    `INSERT INTO ${table} (id, ${columns.join(', ')}, version) VALUES (?, ${columns.map(() => '?').join(', ')}, 1)`,
    [id, ...Object.values(values)],
  );
}
