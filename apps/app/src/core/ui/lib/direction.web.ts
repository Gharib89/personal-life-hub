import type { ViewProps } from 'react-native';
import { useLocaleContext } from 'react-native-web';

/**
 * Whether layout runs right to left. On the web it is the nearest `dir`, the same context react-native-web
 * resolves start/end styles against, so a mirrored icon always agrees with the layout around it.
 */
export function useIsRTL(): boolean {
  return useLocaleContext().direction === 'rtl';
}

/**
 * Props that write the current direction onto a view's own element. A Modal portals to the document's body, out
 * of the `dir` element I18nProvider renders, so without them the browser lays its rows out left to right.
 */
export function useDirProps(): ViewProps {
  return { dir: useLocaleContext().direction } as ViewProps;
}
