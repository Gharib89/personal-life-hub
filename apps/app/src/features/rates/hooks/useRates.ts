import { useMinuteClock } from '../../../core/i18n';
import { useDatabase, useSyncedQuery } from '../../../core/sync';
import * as repo from '../data/ratesRepository';
import { currencies, parseSnapshots, watchlistOf } from '../model';
import type { RateSnapshotRecord } from '../model';

/**
 * Whether the device has synced, the stored rate snapshots, newest first, the User's base currency and
 * Watchlist, the time now (so a value turns stale with no sync), and the Watchlist write bound to the database.
 */
export function useRates() {
  const db = useDatabase();
  const rows = useSyncedQuery<RateSnapshotRecord>(repo.snapshotsQuery);
  const module = useSyncedQuery<{ id: string; settings: string | null }>(
    repo.ratesModuleQuery,
  )[0];
  const preference = useSyncedQuery<{ base_currency: string | null }>(
    repo.basePreferenceQuery,
  )[0];
  const base = preference?.base_currency || 'USD';
  const snapshots = parseSnapshots(rows);
  const watchlist = watchlistOf(module?.settings ?? null);

  return {
    // Every User has a Preferences row, and it arrives in the same first sync as the snapshots, so until it
    // is here the device has not synced and a missing snapshot says nothing yet (as Tasks waits on its lists).
    synced: preference !== undefined,
    snapshots,
    base,
    watchlist,
    currencies: currencies(snapshots),
    now: useMinuteClock(),
    setWatchlist: (next: string[]) =>
      module ? repo.saveWatchlist(db, module, next) : Promise.resolve(),
  };
}
