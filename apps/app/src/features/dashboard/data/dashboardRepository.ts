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

/** Writes one platform's Layout; the connector uploads it with the row's version as its base. */
export function saveLayout(
  db: AbstractPowerSyncDatabase,
  id: string,
  items: LayoutItem[],
): Promise<void> {
  return localWrite(db, 'layouts', id, { items: JSON.stringify(items) });
}
