import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localWrite } from '../../../core/sync';
import type { LayoutItem } from '../model';

/** The account's Module rows, shared by every device. */
export const modulesQuery = 'SELECT * FROM modules';

/** Both platforms' Layouts; a device shows its own. */
export const layoutsQuery = 'SELECT * FROM layouts';

/** Enables or disables a Module for the whole account. */
export function saveModuleEnabled(
  db: AbstractPowerSyncDatabase,
  id: string,
  enabled: boolean,
): Promise<void> {
  return localWrite(db, 'modules', id, { enabled: enabled ? 1 : 0 });
}

/** One Layout's stored items text as it is now, which may be ahead of what the screen last rendered. */
export async function readLayoutItems(
  db: AbstractPowerSyncDatabase,
  id: string,
): Promise<string | null> {
  const row = await db.getOptional<{ items: string | null }>(
    'SELECT items FROM layouts WHERE id = ?',
    [id],
  );
  return row?.items ?? null;
}

/** Writes one platform's Layout; the connector uploads it with the row's version as its base. */
export function saveLayout(
  db: AbstractPowerSyncDatabase,
  id: string,
  items: LayoutItem[],
): Promise<void> {
  return localWrite(db, 'layouts', id, { items: JSON.stringify(items) });
}
