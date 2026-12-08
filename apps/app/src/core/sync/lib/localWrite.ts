import type { AbstractPowerSyncDatabase } from '@powersync/common';
import type { Database } from './schema';

type Columns<T extends keyof Database> = Partial<
  Omit<Database[T], 'id' | 'version'>
>;

/**
 * The one path for a local write: updates the row and bumps its local version in the same statement.
 * The bump matches the one the backend makes on applying the change, so a second write queued before the
 * download lands is made against this one, not against the same base (ADR 0010). The connector drops the
 * bumped version on upload. An empty `values` writes nothing.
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
  await db.execute(
    `UPDATE ${table} SET ${set}, version = version + 1 WHERE id = ?`,
    [...entries.map(([, value]) => value), id],
  );
}

/**
 * The one path for a new row: inserts it at version 1, the version the backend gives it on applying the
 * insert, so a write queued after it is made against the same base. The connector drops the version on upload.
 */
export async function localInsert<T extends keyof Database>(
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
