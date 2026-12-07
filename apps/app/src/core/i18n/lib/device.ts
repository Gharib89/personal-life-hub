import { I18nManager, Platform } from 'react-native';
import type { Language } from './format';

/**
 * The language before the Preference is known. Native platforms apply right to left only at start-up and keep
 * the direction they were last set to, so there the direction the app started in decides; the web takes the
 * browser's locale.
 */
export function deviceLanguage(): Language {
  if (Platform.OS !== 'web') return I18nManager.isRTL ? 'ar' : 'en';
  return Intl.DateTimeFormat().resolvedOptions().locale.startsWith('ar')
    ? 'ar'
    : 'en';
}

export const deviceTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Sets the native layout direction for `language` from the next start; the web follows the provider's `dir`. */
export function applyDirection(language: Language): void {
  const rtl = language === 'ar';
  // An English User on an Arabic device must not inherit the device's right to left.
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}
