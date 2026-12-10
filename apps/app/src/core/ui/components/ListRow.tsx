import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusRing } from '../lib/focus';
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
  const { handlers, ring } = useFocusRing();
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    minHeight: control.height,
    minWidth: control.height,
    borderBottomWidth: divider ? control.hairline : 0,
    borderBottomColor: colors.border,
  } as const;
  const content = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {/* Its own box, so the row centres it: a Badge aligns itself to the start of whatever holds it. */}
      {trailing ? <View>{trailing}</View> : null}
      {chevron ? <Icon name="chevron" tone="textMuted" /> : null}
    </>
  );
  // A row with nothing to press is plain content, so a screen reader does not announce a disabled control.
  return onPress ? (
    <Pressable
      testID={testID}
      role="button"
      onPress={onPress}
      {...handlers}
      style={{ ...style, ...ring }}
    >
      {content}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>
      {content}
    </View>
  );
}
