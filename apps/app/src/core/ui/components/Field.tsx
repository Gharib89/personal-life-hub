import { TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { fontFamily, useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/** A labelled text input. */
export function Field({
  label,
  icon,
  ...input
}: { label: string; icon?: IconName } & TextInputProps) {
  const { colors, space, radius, typeScale, control } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" weight="medium" tone="textMuted">
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          backgroundColor: colors.surface,
          borderWidth: control.hairline,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
        }}
      >
        {icon ? <Icon name={icon} tone="textMuted" /> : null}
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...input}
          style={{
            flex: 1,
            fontFamily: fontFamily('regular', input.value),
            fontSize: typeScale.body.fontSize,
            color: colors.text,
            paddingVertical: space.sm,
            textAlign: 'auto',
          }}
        />
      </View>
    </View>
  );
}
