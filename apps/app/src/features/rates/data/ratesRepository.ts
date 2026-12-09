import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localWrite } from '../../../core/sync';

/** The stored snapshots, newest first: enough for the converter, the Watchlist and a month's history. */
export const snapshotsQuery =
  'SELECT * FROM rate_snapshots ORDER BY day DESC LIMIT 31';
/** The Rates Module's row, whose settings hold the Watchlist. */
export const ratesModuleQuery =
  "SELECT id, settings FROM modules WHERE module = 'rates' LIMIT 1";
/** The User's base currency, from their one Preferences row. */
export const basePreferenceQuery =
  'SELECT id, base_currency FROM preferences LIMIT 1';

/** Writes `watchlist` into the Module's settings, keeping any other setting it holds. */
export function saveWatchlist(
  db: AbstractPowerSyncDatabase,
  module: { id: string; settings: string | null },
  watchlist: string[],
): Promise<void> {
  let settings: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(module.settings ?? '{}');
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed))
      settings = parsed as Record<string, unknown>;
  } catch {
    // Unreadable settings are replaced.
  }
  return localWrite(db, 'modules', module.id, {
    settings: JSON.stringify({ ...settings, watchlist }),
  });
}
