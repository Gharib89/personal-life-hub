import { useDatabase, useSyncedQuery } from '../../../core/sync';
import {
  preferencesQuery,
  savePreferences,
} from '../data/preferencesRepository';
import { toRow } from '../model';
import type { Draft, PreferencesRecord } from '../model';

/**
 * The synced Preferences row, undefined until the first sync, a save of the fields the User edited, and a save
 * of the AI switch.
 */
export function usePreferences(): {
  prefs: PreferencesRecord | undefined;
  save: (edits: Partial<Draft>) => Promise<void>;
  setAi: (on: boolean) => Promise<void>;
} {
  const db = useDatabase();
  const prefs = useSyncedQuery<PreferencesRecord>(preferencesQuery)[0];
  return {
    prefs,
    save: async (edits) => {
      if (prefs) await savePreferences(db, prefs.id, toRow(edits));
    },
    setAi: async (on) => {
      if (prefs)
        await savePreferences(db, prefs.id, { ai_enabled: on ? 1 : 0 });
    },
  };
}
