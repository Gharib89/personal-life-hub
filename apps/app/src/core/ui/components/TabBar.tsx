import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';
import type { NavItem } from './TopBar';

/** The bottom tab bar of a one-column screen: each destination's icon over its label, clear of the device's insets. */
export function TabBar({
  items,
  active,
  onNavigate,
}: {
  items: NavItem[];
  active: string;
  onNavigate: (key: string) => void;
}) {
  const { colors, control } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="tab-bar"
      role="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderTopWidth: control.hairline,
        borderTopColor: colors.border,
        paddingBottom: insets.bottom,
        paddingHorizontal: Math.max(insets.left, insets.right),
      }}
    >
      {items.map((item) => (
        <Tab
          key={item.key}
          item={item}
          on={item.key === active}
          onPress={() => onNavigate(item.key)}
        />
      ))}
    </View>
  );
}

function Tab({
  item,
  on,
  onPress,
}: {
  item: NavItem;
  on: boolean;
  onPress: () => void;
}) {
  const { space, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={`tab-${item.key}`}
      role="tab"
      aria-selected={on}
      onPress={onPress}
      {...handlers}
      style={{
        flex: 1,
        alignItems: 'center',
        gap: space.xs / 2,
        paddingVertical: space.sm,
        minHeight: control.height,
        ...ring,
      }}
    >
      <Icon name={item.icon} tone={on ? 'accent' : 'textMuted'} />
      <Text
        variant="caption"
        weight={on ? 'bold' : 'medium'}
        tone={on ? 'accent' : 'textMuted'}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}
