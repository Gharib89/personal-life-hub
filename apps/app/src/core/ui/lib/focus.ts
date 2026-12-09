import { createContext, useContext, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { useTheme } from './theme';

/** True inside an inverse Card, whose controls draw their focus outline in the card's text colour. */
export const InverseSurface = createContext(false);

type FocusTarget = { matches?: (selector: string) => boolean } | null;

/**
 * The keyboard focus outline (DESIGN.md, Components): spread `handlers` onto the control and `ring` into its style.
 * A browser says whether focus came from the keyboard through `:focus-visible`; a native platform cannot, and
 * focuses a pressable only from a keyboard or a remote, so there any focus shows it.
 */
export function useFocusRing(): {
  handlers: {
    onFocus: (e: { nativeEvent?: { target?: unknown } }) => void;
    onBlur: () => void;
  };
  ring: ViewStyle;
} {
  const { colors, control } = useTheme();
  const inverse = useContext(InverseSurface);
  const [shown, setShown] = useState(false);
  return {
    handlers: {
      onFocus: (e) => {
        const target = e.nativeEvent?.target as FocusTarget;
        setShown(target?.matches ? target.matches(':focus-visible') : true);
      },
      onBlur: () => setShown(false),
    },
    ring: shown
      ? {
          outlineWidth: control.focusWidth,
          outlineOffset: control.focusOffset,
          outlineStyle: 'solid',
          outlineColor: inverse ? colors.onInverse : colors.accent,
        }
      : {},
  };
}
