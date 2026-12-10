import type { PreferencesRecord } from '../../sync';

/**
 * The Preferences every screen formats with. The row is the Preferences feature's, which writes it; core/i18n
 * only reads these columns, since every feature that shows text, a date or a number needs them.
 */
export const localeQuery =
  'SELECT language, time_zone, hijri_display, hijri_adjustment, first_day_of_week FROM preferences LIMIT 1';

export type LocaleRow = Pick<
  PreferencesRecord,
  | 'language'
  | 'time_zone'
  | 'hijri_display'
  | 'hijri_adjustment'
  | 'first_day_of_week'
>;
