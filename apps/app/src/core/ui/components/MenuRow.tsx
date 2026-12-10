import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import type { IconName } from './Icon';
import { Icon } from './Icon';
import { Text } from './Text';

/**
 * One row of a Menu or Sheet of choices (DESIGN.md, Menu): an optional icon, a label, and whatever trails it. A
 * disabled row stays in the list, dimmed, so the User sees the choice exists. `danger` writes the label in the
 * danger colour.
 */
export function MenuRow({
  label,
  icon,
  danger,
  disabled,
  trailing,
  onPress,
  testID,
}: {
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  trailing?: ReactNode;
  onPress?: () => void;
  testID?: string;
}) {
  const { space, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="button"
      disabled={disabled}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: control.height,
          opacity: disabled
            ? opacity.disabled
            : pressed
              ? opacity.pressed
              : hovered
                ? opacity.hovered
                : 1,
          ...ring,
        };
      }}
    >
      {icon ? <Icon name={icon} tone="accent" /> : null}
      <Text tone={danger ? 'danger' : 'text'} style={{ flex: 1 }}>
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}

/** The hairline between two groups of Menu rows. */
export function MenuDivider() {
  const { colors, control } = useTheme();
  return (
    <View
      style={{ height: control.hairline, backgroundColor: colors.border }}
    />
  );
}
