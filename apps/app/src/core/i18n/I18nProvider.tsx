import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { useLocaleRow } from './hooks/useLocaleRow';
import { DEFAULT_FIRST_DAY, I18nContext, makeI18n } from './lib/context';
import { applyDirection, deviceLanguage, deviceTimeZone } from './lib/device';

/**
 * Gives `useI18n` the User's language, time zone, hijri display and first day of week from their Preferences, or the device's
 * before the first sync. Its own entry point, mounted by the root layout inside the sync provider.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const row = useLocaleRow();
  const [started] = useState(deviceLanguage);
  const chosen =
    row?.language === 'ar' || row?.language === 'en' ? row.language : null;
  const web = Platform.OS === 'web';
  // Native lays out in the direction it started in, so it keeps the language it started with. The next start
  // follows the saved Preference, whichever device saved it, so a saved return to the started language also
  // undoes a direction another device's choice set; a switch on this device reloads.
  const language = web ? (chosen ?? started) : started;
  useEffect(() => {
    if (!web && chosen) applyDirection(chosen);
  }, [web, chosen]);

  const timeZone = row?.time_zone || deviceTimeZone();
  const hijri = row?.hijri_display === 1;
  const hijriAdjustment = row?.hijri_adjustment ?? 0;
  const firstDay = row?.first_day_of_week ?? DEFAULT_FIRST_DAY;
  const value = useMemo(
    () => makeI18n({ language, timeZone, hijri, hijriAdjustment, firstDay }),
    [language, timeZone, hijri, hijriAdjustment, firstDay],
  );

  const provided = (
    <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
  );
  if (!web) return provided;
  // react-native-web resolves start/end styles, and core/ui its mirrored icons, against the nearest `dir`.
  const attributes = { dir: language === 'ar' ? 'rtl' : 'ltr', lang: language };
  return (
    <View {...(attributes as ViewProps)} style={{ flex: 1 }}>
      {provided}
    </View>
  );
}
