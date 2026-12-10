import { createContext, useContext } from 'react';
import { ar } from './ar';
import { deviceLanguage, deviceTimeZone } from './device';
import { en } from './en';
import type { TranslationKey } from './en';
import { localeFormat } from './format';
import type { Format, Language, LocaleSettings } from './format';

export const translations: Record<Language, Record<TranslationKey, string>> = {
  en,
  ar,
};

export type I18n = {
  language: Language;
  /** The day the User's week starts on, 0 Sunday to 6 Saturday. */
  firstDay: number;
  /** The User's Hijri Adjustment in whole days, which the prayer hook reads to decide Ramadan as hijri dates do. */
  hijriAdjustment: number;
  /** The string for `key` in the language, each `{name}` in it replaced by `values[name]`. */
  t: (key: TranslationKey, values?: Record<string, string>) => string;
  format: Format;
};

export function makeI18n(settings: LocaleSettings): I18n {
  const strings = translations[settings.language];
  return {
    language: settings.language,
    firstDay: settings.firstDay,
    hijriAdjustment: settings.hijriAdjustment,
    t: (key, values) =>
      strings[key].replace(
        /\{(\w+)\}/g,
        (match, name: string) => values?.[name] ?? match,
      ),
    format: localeFormat(settings),
  };
}

/** Monday, the week start a new account gets, until the Preference has synced. */
export const DEFAULT_FIRST_DAY = 1;

// Outside the provider, as in a component's own test, the device's language and zone.
export const I18nContext = createContext<I18n>(
  makeI18n({
    language: deviceLanguage(),
    timeZone: deviceTimeZone(),
    hijri: false,
    hijriAdjustment: 0,
    firstDay: DEFAULT_FIRST_DAY,
  }),
);

/** The language, its strings and its formatters, from the User's Preferences. */
export const useI18n = (): I18n => useContext(I18nContext);
