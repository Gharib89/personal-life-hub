import { Platform, Pressable } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Text } from './Text';

/**
 * A selectable choice, for a filter or an option (DESIGN.md, Chip): a toggle button whose selection a screen reader
 * hears as pressed on the web and as selected on Android and iOS.
 * Selected is `accent` with `onAccent`; unselected is `surfaceAlt` with `text` and a `border` edge.
 */
export function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors, space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="button"
      // React Native has no `aria-pressed`, and `aria-selected` is not allowed on a web button, so each platform
      // gets the state it reads.
      {...(Platform.OS === 'web'
        ? { 'aria-pressed': selected }
        : { 'aria-selected': selected })}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: control.height,
          minWidth: control.height,
          paddingVertical: space.sm,
          paddingHorizontal: space.md,
          borderRadius: radius.md,
          borderWidth: control.hairline,
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.accent : colors.surfaceAlt,
          ...ring,
          opacity: pressed ? opacity.pressed : hovered ? opacity.hovered : 1,
        };
      }}
    >
      <Text tone={selected ? 'onAccent' : 'text'}>{label}</Text>
    </Pressable>
  );
}
