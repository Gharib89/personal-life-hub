import type { ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { fontFamily, useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/** A caption label over a form control; Field and Select share it so their labels match. */
export function Labelled({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" weight="medium" tone="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** A labelled text input. Its look is the kit's, so it takes no `style`. */
export function Field({
  label,
  icon,
  ...input
}: { label: string; icon?: IconName } & Omit<TextInputProps, 'style'>) {
  const { colors, space, radius, typeScale, control } = useTheme();
  return (
    <Labelled label={label}>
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
    </Labelled>
  );
}
