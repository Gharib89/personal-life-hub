import { Pressable } from 'react-native';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';

/** A round `highlight` button floating at the bottom end of its container, with a plus. */
export function Fab({
  label,
  onPress,
  testID,
}: {
  /** Read by a screen reader; the button shows only the plus. */
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors, space, control, elevation } = useTheme();
  return (
    <Pressable
      testID={testID}
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        position: 'absolute',
        bottom: space.lg,
        end: space.lg,
        width: control.fab,
        height: control.fab,
        borderRadius: control.fab / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.highlight,
        boxShadow: elevation.card,
      }}
    >
      <Icon name="plus" tone="onHighlight" />
    </Pressable>
  );
}
