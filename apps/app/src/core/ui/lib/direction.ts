import { I18nManager } from 'react-native';

/** Whether layout runs right to left. Native platforms set it app-wide through I18nManager (#38). */
export function useIsRTL(): boolean {
  return I18nManager.isRTL;
}
