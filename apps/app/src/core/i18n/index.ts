// core/i18n: the app's language, its translation files and how dates, times and numbers read. The provider is
// `I18nProvider.tsx`.
export { translations, useI18n } from './lib/context';
export type { I18n } from './lib/context';
export { useMinuteClock } from './hooks/useMinuteClock';
export { deviceLanguage, deviceTimeZone } from './lib/device';
export type { TranslationKey } from './lib/en';
export { hijriMonth, localDay, localeFormat } from './lib/format';
export type { Format, Language, LocaleSettings } from './lib/format';
export { useLanguageSwitch } from './lib/switch';
export type { LanguageSwitch } from './lib/switch';
