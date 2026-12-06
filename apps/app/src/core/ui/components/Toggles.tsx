import { Pressable, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

type ToggleProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
};

/** An on/off setting. The thumb sits at the end when on, so it mirrors in right-to-left layout. */
export function Switch({ label, value, onValueChange, testID }: ToggleProps) {
  const { colors, space, control } = useTheme();
  const { width, height, inset } = control.switch;
  const thumb = height - inset * 2;
  return (
    <Pressable
      testID={testID}
      role="switch"
      aria-checked={value}
      aria-label={label}
      onPress={() => onValueChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
    >
      <Text style={{ flex: 1 }}>{label}</Text>
      <View
        style={{
          width,
          height,
          borderRadius: height / 2,
          padding: inset,
          backgroundColor: value ? colors.accent : colors.border,
          alignItems: value ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: thumb,
            height: thumb,
            borderRadius: thumb / 2,
            backgroundColor: value ? colors.onAccent : colors.surface,
          }}
        />
      </View>
    </Pressable>
  );
}

export function Checkbox({ label, value, onValueChange, testID }: ToggleProps) {
  const { colors, space, radius, control } = useTheme();
  const { size, border, glyph } = control.checkbox;
  return (
    <Pressable
      testID={testID}
      role="checkbox"
      aria-checked={value}
      aria-label={label}
      onPress={() => onValueChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius.sm,
          borderWidth: border,
          borderColor: value ? colors.accent : colors.textMuted,
          backgroundColor: value ? colors.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {value ? <Icon name="check" size={glyph} tone="onAccent" /> : null}
      </View>
      <Text style={{ flex: 1 }}>{label}</Text>
    </Pressable>
  );
}
