import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { Icon, Text, useTheme } from '../../../core/ui';
import type { IconName } from '../../../core/ui';

/**
 * One row of a Menu or Sheet of choices: an optional icon, a label, and whatever trails it. A disabled row stays
 * in the list, dimmed, so the User sees the choice exists. `danger` writes the label in the danger colour.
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
          gap: space.sm,
          minHeight: control.height,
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
      {icon ? <Icon name={icon} tone="accent" /> : null}
      <Text tone={danger ? 'danger' : 'text'} style={{ flex: 1 }}>
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}
