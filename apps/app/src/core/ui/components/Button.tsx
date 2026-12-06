import { Pressable } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

export type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger';

// Each kind's fill and label colour; DESIGN.md keeps one primary button per view.
const KINDS: Record<
  ButtonKind,
  { fill: keyof Palette | null; label: keyof Palette; outlined: boolean }
> = {
  primary: { fill: 'accent', label: 'onAccent', outlined: false },
  secondary: { fill: 'surfaceAlt', label: 'text', outlined: true },
  ghost: { fill: null, label: 'accent', outlined: false },
  danger: { fill: 'danger', label: 'surface', outlined: false },
};

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  testID,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, space, radius, control, opacity } = useTheme();
  const { fill, label, outlined } = KINDS[kind];
  return (
    <Pressable
      testID={testID}
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: 'flex-start',
          gap: space.xs,
          backgroundColor: fill ? colors[fill] : 'transparent',
          borderRadius: radius.md,
          borderWidth: outlined ? control.hairline : 0,
          borderColor: colors.border,
          paddingVertical: space.sm,
          paddingHorizontal: space.md,
          opacity: disabled
            ? opacity.disabled
            : pressed
              ? opacity.pressed
              : hovered
                ? opacity.hovered
                : 1,
        };
      }}
    >
      {icon ? <Icon name={icon} tone={label} /> : null}
      <Text weight="medium" tone={label}>
        {title}
      </Text>
    </Pressable>
  );
}
