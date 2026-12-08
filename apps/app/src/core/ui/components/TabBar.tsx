import { Pressable, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';
import type { NavItem } from './TopBar';

/** The bottom tab bar of a one-column screen: each destination's icon over its label, padded for `bottomInset`. */
export function TabBar({
  items,
  active,
  onNavigate,
  bottomInset,
}: {
  items: NavItem[];
  active: string;
  onNavigate: (key: string) => void;
  /** The gesture bar's height, which the bar stands clear of. */
  bottomInset: number;
}) {
  const { colors, space, control } = useTheme();
  return (
    <View
      testID="tab-bar"
      role="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderTopWidth: control.hairline,
        borderTopColor: colors.border,
        paddingBottom: bottomInset,
      }}
    >
      {items.map((item) => {
        const on = item.key === active;
        return (
          <Pressable
            key={item.key}
            testID={`tab-${item.key}`}
            role="tab"
            aria-selected={on}
            onPress={() => onNavigate(item.key)}
            style={{
              flex: 1,
              alignItems: 'center',
              gap: space.xs / 2,
              paddingVertical: space.sm,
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
      })}
    </View>
  );
}
