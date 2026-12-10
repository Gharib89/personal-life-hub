import { useCallback, useMemo } from 'react';
import { useI18n, useMinuteClock } from '../../../core/i18n';
import type { SavedLocationRecord } from '../../../core/sync';
import { useSavedLocations } from '../../locations';
import { nextPrayer, prayerMonth } from '../model';
import type { NextPrayer, PrayerDay } from '../model';

/**
 * The Default Location's prayer times, computed on this device (nothing is stored): ready once the Preferences
 * have synced, the Default Location or null, the time now (refreshed each minute), the next of the five prayers
 * and a month's days on the Default Location's clock. Ramadan is read through the User's Hijri Adjustment, as
 * every hijri date is.
 */
export function usePrayerTimes(): {
  ready: boolean;
  location: SavedLocationRecord | null;
  now: Date;
  next: NextPrayer | null;
  /** Every day of `monthIso`, YYYY-MM; none while there is no Default Location. */
  month: (monthIso: string) => PrayerDay[];
} {
  const { ready, defaultLocation } = useSavedLocations();
  const { hijriAdjustment } = useI18n();
  const now = useMinuteClock();
  const location = defaultLocation ?? null;
  const next = useMemo(
    () => (location ? nextPrayer(location, now, hijriAdjustment) : null),
    [location, now, hijriAdjustment],
  );
  const month = useCallback(
    (monthIso: string) =>
      location ? prayerMonth(location, monthIso, hijriAdjustment) : [],
    [location, hijriAdjustment],
  );
  return { ready, location, now, next, month };
}
