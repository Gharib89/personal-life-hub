import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localWrite } from '../../../core/sync';
import type { PreferencesValues } from '../model';

/** The User's one Preferences row. */
export const preferencesQuery = 'SELECT * FROM preferences LIMIT 1';

/** A local write; the connector uploads it with the row's version as its base. */
export function savePreferences(
  db: AbstractPowerSyncDatabase,
  id: string,
  values: PreferencesValues,
): Promise<void> {
  return localWrite(db, 'preferences', id, values);
}
