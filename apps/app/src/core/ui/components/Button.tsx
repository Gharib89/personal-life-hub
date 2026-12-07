import { Pressable } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

export type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger';

// Each kind's fill and ink (its label colour), as palette keys; DESIGN.md keeps one primary button per view.
const KINDS: Record<
  ButtonKind,
  { fill: keyof Palette | null; ink: keyof Palette; outlined: boolean }
> = {
  primary: { fill: 'accent', ink: 'onAccent', outlined: false },
  secondary: { fill: 'surfaceAlt', ink: 'text', outlined: true },
  ghost: { fill: null, ink: 'accent', outlined: false },
  danger: { fill: 'danger', ink: 'surface', outlined: false },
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
  const { fill, ink, outlined } = KINDS[kind];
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
      {icon ? <Icon name={icon} tone={ink} /> : null}
      <Text weight="medium" tone={ink}>
        {title}
      </Text>
    </Pressable>
  );
}
