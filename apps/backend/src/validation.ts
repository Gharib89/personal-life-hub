// Business-rule checks for Preferences values. Each returns the value to store
// (normalised) or null when the rule fails.

// An IANA zone name the runtime knows. Returns the canonical name, or null.
// Offsets such as "+01:00" parse in Intl but are not zone names, so they are refused.
export function validTimeZone(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64)
    return null;
  if (!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(value)) return null;
  try {
    return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions()
      .timeZone;
  } catch {
    return null;
  }
}

let currencies: Set<string> | undefined;

// ISO 4217: three uppercase letters that Intl lists as a currency.
export function validBaseCurrency(value: unknown): string | null {
  if (typeof value !== 'string' || !/^[A-Z]{3}$/.test(value)) return null;
  currencies ??= new Set(Intl.supportedValuesOf('currency'));
  return currencies.has(value) ? value : null;
}

// 0 = Sunday ... 6 = Saturday.
export function validFirstDayOfWeek(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 6
    ? value
    : null;
}

export function validTemperatureUnit(
  value: unknown,
): 'celsius' | 'fahrenheit' | null {
  return value === 'celsius' || value === 'fahrenheit' ? value : null;
}

// The languages the app has translation files for.
export function validLanguage(value: unknown): 'en' | 'ar' | null {
  return value === 'en' || value === 'ar' ? value : null;
}

// A switch Preference (ai_enabled, hijri_display). PowerSync stores a boolean as an
// integer, so a device uploads 0 or 1.
export function validSwitch(value: unknown): boolean | null {
  if (value === 0 || value === false) return false;
  if (value === 1 || value === true) return true;
  return null;
}

// Whole days, -2 to +2 (GLOSSARY: Hijri Adjustment).
export function validHijriAdjustment(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= -2 &&
    value <= 2
    ? value
    : null;
}

// Trimmed, at most 80 characters. Empty is allowed (the default).
export function validDisplayName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return [...trimmed].length <= 80 ? trimmed : null;
}

// Trimmed text of 1 to `max` characters, for a Saved Location's name and place.
const text =
  (max: number) =>
  (value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    const length = [...trimmed].length;
    return length >= 1 && length <= max ? trimmed : null;
  };

/** A Saved Location's own name, such as "Home": 1 to 80 characters after trimming. */
export const validLocationName = text(80);

/** The place a search or the position found, such as "Nasr City": 1 to 120 characters after trimming. */
export const validPlace = text(120);

/** A country's name in the language the search answered in. */
export const validCountry = text(80);

// ISO 3166-1 alpha-2, as the place search returns it.
export function validCountryCode(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value) ? value : null;
}

const degrees = (limit: number) => (value: unknown) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= -limit &&
  value <= limit
    ? value
    : null;

export const validLatitude = degrees(90);
export const validLongitude = degrees(180);

/** The Modules every account has (GLOSSARY: Module), in their default order. Later phases add theirs. */
export const MODULES = [
  'calendar',
  'tasks',
  'notes',
  'weather',
  'prayer_times',
] as const;

/** The platforms that each have a Layout (GLOSSARY: Layout). */
export const PLATFORMS = ['web', 'mobile'] as const;

// PowerSync uploads a JSON column as its text; a JSON value is accepted as is.
function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const MAX_SETTINGS_BYTES = 4096;

// A Module's settings: a JSON object of at most 4 KB. Each Module's feature narrows its own keys.
export function validModuleSettings(
  value: unknown,
): Record<string, unknown> | null {
  const parsed = parseJson(value);
  if (!isRecord(parsed)) return null;
  return Buffer.byteLength(JSON.stringify(parsed)) <= MAX_SETTINGS_BYTES
    ? parsed
    : null;
}

export type LayoutItem = {
  module: string;
  span: number;
  rows: number;
  hidden: boolean;
};

const whole = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

// ADR 0015: an ordered list showing or hiding each known Module at most once, each span 1-4 columns
// and 1-8 rows. A Module's own minimum is the app's to enforce; this is the grid's outer bound.
export function validLayoutItems(value: unknown): LayoutItem[] | null {
  const parsed = parseJson(value);
  if (!Array.isArray(parsed)) return null;
  const seen = new Set<string>();
  for (const item of parsed) {
    if (!isRecord(item) || Object.keys(item).length !== 4) return null;
    const { module, span, rows, hidden } = item;
    if (
      typeof module !== 'string' ||
      !(MODULES as readonly string[]).includes(module) ||
      seen.has(module) ||
      !whole(span, 1, 4) ||
      !whole(rows, 1, 8) ||
      typeof hidden !== 'boolean'
    )
      return null;
    seen.add(module);
  }
  return parsed as LayoutItem[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}
