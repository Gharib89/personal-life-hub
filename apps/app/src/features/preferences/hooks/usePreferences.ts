import { useDatabase, useSyncedQuery } from '../../../core/sync';
import { useCurrencies } from '../../rates';
import {
  preferencesQuery,
  savePreferences,
  taskListsQuery,
} from '../data/preferencesRepository';
import { toRow } from '../model';
import type { Draft, PreferencesRecord, TaskListOption } from '../model';

/**
 * The synced Preferences row, undefined until the first sync, the Task Lists the Default Task List is chosen
 * from, the currencies the rate table lists for the Base currency, a save of the fields the User edited, and a save of the AI switch.
 */
export function usePreferences(): {
  prefs: PreferencesRecord | undefined;
  taskLists: TaskListOption[];
  currencies: string[];
  save: (edits: Partial<Draft>) => Promise<void>;
  setAi: (on: boolean) => Promise<void>;
} {
  const db = useDatabase();
  const prefs = useSyncedQuery<PreferencesRecord>(preferencesQuery)[0];
  const taskLists = useSyncedQuery<TaskListOption>(taskListsQuery);
  const currencies = useCurrencies();
  return {
    prefs,
    taskLists,
    currencies,
    save: async (edits) => {
      if (prefs) await savePreferences(db, prefs.id, toRow(edits));
    },
    setAi: async (on) => {
      if (prefs)
        await savePreferences(db, prefs.id, { ai_enabled: on ? 1 : 0 });
    },
  };
}
