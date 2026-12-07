import { reloadAppAsync } from 'expo';
import { Alert, Platform } from 'react-native';
import { useI18n } from './context';
import { applyDirection } from './device';
import type { Language } from './format';

export type LanguageSwitch = {
  /** On native, asks whether to reload; the web needs no reload, so answers true at once. */
  confirm: () => Promise<boolean>;
  /** Call after the new language is saved. On native, sets the direction and reloads, which it needs. */
  apply: (language: Language) => Promise<void>;
};

/** A User's language switch. The web re-renders from the saved Preference with no reload (ADR 0005). */
export function useLanguageSwitch(): LanguageSwitch {
  const { t } = useI18n();
  const web = Platform.OS === 'web';
  return {
    confirm: () =>
      web
        ? Promise.resolve(true)
        : new Promise((resolve) =>
            Alert.alert(
              t('language.reloadTitle'),
              t('language.reloadBody'),
              [
                {
                  text: t('language.cancel'),
                  style: 'cancel',
                  onPress: () => resolve(false),
                },
                { text: t('language.reload'), onPress: () => resolve(true) },
              ],
              { cancelable: true, onDismiss: () => resolve(false) },
            ),
          ),
    apply: async (language) => {
      if (web) return;
      applyDirection(language);
      await reloadAppAsync(`language: ${language}`);
    },
  };
}
