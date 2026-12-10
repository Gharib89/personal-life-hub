import type { Language } from '../../core/i18n';
import type { PreferencesRecord } from '../../core/sync';

export type { PreferencesRecord };

/** A Task List the Default Task List can be set to. */
export type TaskListOption = { id: string; name: string | null };

/** The form's value for each field the User can edit: text as typed, a choice as its value, a switch as on/off. */
export type Draft = {
  displayName: string;
  timeZone: string;
  firstDay: string;
  unit: string;
  currency: string;
  language: Language;
  hijriDisplay: boolean;
  hijriAdjustment: string;
  /** A Task List id; empty only while the row has none, since the form offers only the User's Task Lists. */
  defaultTaskList: string;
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
  language: 'language',
  hijriDisplay: 'hijri_display',
  hijriAdjustment: 'hijri_adjustment',
  defaultTaskList: 'default_task_list_id',
};

/** The time zone's place, as "Cairo" for Africa/Cairo or "Buenos Aires" for America/Argentina/Buenos_Aires. */
export const zonePlace = (timeZone: string) =>
  (timeZone.split('/').at(-1) ?? '').replaceAll('_', ' ');

/**
 * The Hijri Adjustments the form offers, in days: one either way covers a local moon sighting that differs from
 * Umm al-Qura's count. A two-day shift an earlier version saved stays an option until it is changed, as a Time
 * picker keeps a stored time between its half hours (DESIGN.md).
 */
export function hijriAdjustments(current: number): number[] {
  const offered = [-1, 0, 1];
  return offered.includes(current)
    ? offered
    : [...offered, current].sort((a, b) => a - b);
}

export const toDraft = (p: PreferencesRecord): Draft => ({
  displayName: p.display_name ?? '',
  timeZone: p.time_zone ?? '',
  firstDay: String(p.first_day_of_week ?? ''),
  unit: p.temperature_unit ?? '',
  currency: p.base_currency ?? '',
  language: p.language === 'ar' ? 'ar' : 'en',
  hijriDisplay: p.hijri_display === 1,
  hijriAdjustment: String(p.hijri_adjustment ?? 0),
  defaultTaskList: p.default_task_list_id ?? '',
});

/**
 * The row values for the edited fields. Validation is the backend's, so an empty first day goes up as null
 * (Number('') would be 0, a valid Sunday) and is rejected there. The row holds a switch as 0 or 1.
 */
export function toRow(edits: Partial<Draft>): PreferencesValues {
  const toColumnValue = (key: keyof Draft, fieldValue: string | boolean) => {
    if (typeof fieldValue === 'boolean') return fieldValue ? 1 : 0;
    if (key === 'firstDay' || key === 'hijriAdjustment')
      return fieldValue.trim() === '' ? null : Number(fieldValue);
    return fieldValue;
  };
  return Object.fromEntries(
    (Object.entries(edits) as [keyof Draft, string | boolean][]).map(
      ([key, fieldValue]) => [columns[key], toColumnValue(key, fieldValue)],
    ),
  );
}
