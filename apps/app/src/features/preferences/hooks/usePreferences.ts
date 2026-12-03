import { useDatabase, useSyncedQuery } from '../../../core/sync';
import {
  preferencesQuery,
  savePreferences,
} from '../data/preferencesRepository';
import { toRow } from '../model';
import type { Draft, PreferencesRecord } from '../model';

/** The synced Preferences row, undefined until the first sync, and a save of the fields the User edited. */
export function usePreferences(): {
  prefs: PreferencesRecord | undefined;
  save: (edits: Partial<Draft>) => Promise<void>;
} {
  const db = useDatabase();
  const prefs = useSyncedQuery<PreferencesRecord>(preferencesQuery)[0];
  return {
    prefs,
    save: async (edits) => {
      if (prefs) await savePreferences(db, prefs.id, toRow(edits));
    },
  };
}
