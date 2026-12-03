import type { PreferencesRecord } from '../../core/sync';

export type { PreferencesRecord };

/** The form's text for each field the User can edit. */
export type Draft = {
  displayName: string;
  timeZone: string;
  firstDay: string;
  unit: string;
  currency: string;
};

type Column = keyof Omit<PreferencesRecord, 'id' | 'version' | 'updated_at'>;

/** The columns a save writes; `id` and `version` are `localWrite`'s, `updated_at` the backend's. */
export type PreferencesValues = Partial<Pick<PreferencesRecord, Column>>;

const columns: Record<keyof Draft, Column> = {
  displayName: 'display_name',
  timeZone: 'time_zone',
  firstDay: 'first_day_of_week',
  unit: 'temperature_unit',
  currency: 'base_currency',
};

export const toDraft = (p: PreferencesRecord): Draft => ({
  displayName: p.display_name ?? '',
  timeZone: p.time_zone ?? '',
  firstDay: String(p.first_day_of_week ?? ''),
  unit: p.temperature_unit ?? '',
  currency: p.base_currency ?? '',
});

/**
 * The row values for the edited fields. Validation is the backend's, so an empty first day goes up as null
 * (Number('') would be 0, a valid Sunday) and is rejected there.
 */
export function toRow(edits: Partial<Draft>): PreferencesValues {
  return Object.fromEntries(
    (Object.entries(edits) as [keyof Draft, string][]).map(([key, value]) => [
      columns[key],
      key === 'firstDay' ? (value.trim() === '' ? null : Number(value)) : value,
    ]),
  );
}
