import { useSyncedQuery } from '../../sync';
import { localeQuery } from '../data/localeQuery';
import type { LocaleRow } from '../data/localeQuery';

/** The synced Preferences columns every screen formats with; undefined until the first sync. */
export function useLocaleRow(): LocaleRow | undefined {
  return useSyncedQuery<LocaleRow>(localeQuery)[0];
}
