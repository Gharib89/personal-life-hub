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

// The AI switch. PowerSync holds a boolean as an integer, so a device uploads 1 or 0.
export function validAiEnabled(value: unknown): boolean | null {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  return null;
}

// The languages the app has translation files for.
export function validLanguage(value: unknown): 'en' | 'ar' | null {
  return value === 'en' || value === 'ar' ? value : null;
}

// PowerSync stores a boolean as an integer, so the device uploads 0 or 1.
export function validHijriDisplay(value: unknown): boolean | null {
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}
