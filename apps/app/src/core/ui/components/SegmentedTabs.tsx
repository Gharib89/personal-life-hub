import { Pressable, View } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Option } from './Select';
import { Text } from './Text';

/** A short row of mutually exclusive tabs, such as Today / Week / Month. */
export function SegmentedTabs({
  options,
  value,
  onChange,
  testID,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  testID?: string;
}) {
  const { colors, space, radius, elevation, control } = useTheme();
  return (
    <View
      testID={testID}
      role="tablist"
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.md,
        padding: control.segmentedInset,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            role="tab"
            aria-selected={active}
            onPress={() => onChange(o.value)}
            style={{
              paddingHorizontal: space.md,
              paddingVertical: space.xs,
              borderRadius: radius.sm,
              backgroundColor: active ? colors.surface : 'transparent',
              boxShadow: active ? elevation.tab : 'none',
            }}
          >
            <Text
              variant="caption"
              weight={active ? 'bold' : 'medium'}
              tone={active ? 'text' : 'textMuted'}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
