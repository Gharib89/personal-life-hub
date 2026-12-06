import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** One row of a list: an optional leading element, a title and subtitle, a trailing element and a chevron. */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  chevron,
  divider = true,
  onPress,
  testID,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  divider?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const { colors, space, control } = useTheme();
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm,
        borderBottomWidth: divider ? control.hairline : 0,
        borderBottomColor: colors.border,
      }}
    >
      {leading}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron" tone="textMuted" /> : null}
    </Pressable>
  );
}
