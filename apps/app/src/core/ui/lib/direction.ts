import { I18nManager } from 'react-native';
import type { ViewProps } from 'react-native';

/** Whether layout runs right to left. Native platforms set it app-wide through I18nManager (#38). */
export function useIsRTL(): boolean {
  return I18nManager.isRTL;
}

/** Nothing on native, where I18nManager sets the direction for every view, a Modal's included. */
export function useDirProps(): ViewProps {
  return {};
}
