import { Pressable, View } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

type ToggleProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
};

/**
 * An on/off setting. The thumb sits at the end when on, so it mirrors in right-to-left layout. With `hideLabel` the
 * label is only read by a screen reader, for a SettingsRow that shows its own.
 */
export function Switch({
  label,
  value,
  onValueChange,
  testID,
  hideLabel,
}: ToggleProps & { hideLabel?: boolean }) {
  const { colors, space, control } = useTheme();
  const { width, height, inset } = control.switch;
  const thumb = height - inset * 2;
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="switch"
      aria-checked={value}
      aria-label={label}
      onPress={() => onValueChange(!value)}
      {...handlers}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
        minHeight: control.height,
        minWidth: control.height,
        ...ring,
      }}
    >
      {hideLabel ? null : <Text style={{ flex: 1 }}>{label}</Text>}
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

/** A tick box. With `hideLabel` the label is only read by a screen reader, for a row that shows its own text. */
export function Checkbox({
  label,
  value,
  onValueChange,
  testID,
  hideLabel,
}: ToggleProps & { hideLabel?: boolean }) {
  const { colors, space, radius, control } = useTheme();
  const { size, border, glyph } = control.checkbox;
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="checkbox"
      aria-checked={value}
      aria-label={label}
      onPress={() => onValueChange(!value)}
      {...handlers}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
        minHeight: control.height,
        minWidth: control.height,
        ...ring,
      }}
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
      {hideLabel ? null : <Text style={{ flex: 1 }}>{label}</Text>}
    </Pressable>
  );
}
