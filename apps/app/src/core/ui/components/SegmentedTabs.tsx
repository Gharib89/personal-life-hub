import { Pressable, View } from 'react-native';
import { useFocusRing } from '../lib/focus';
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
  const { colors, radius, control } = useTheme();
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
      {options.map((o) => (
        <Segment
          key={o.value}
          label={o.label}
          active={o.value === value}
          onPress={() => onChange(o.value)}
          testID={testID ? `${testID}-${o.value}` : undefined}
        />
      ))}
    </View>
  );
}

function Segment({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors, space, radius, elevation, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="tab"
      aria-selected={active}
      onPress={onPress}
      {...handlers}
      style={{
        justifyContent: 'center',
        paddingHorizontal: space.md,
        minHeight: control.height,
        minWidth: control.height,
        borderRadius: radius.sm,
        backgroundColor: active ? colors.surface : 'transparent',
        boxShadow: active ? elevation.tab : 'none',
        ...ring,
      }}
    >
      <Text
        variant="caption"
        weight={active ? 'bold' : 'medium'}
        tone={active ? 'text' : 'textMuted'}
      >
        {label}
      </Text>
    </Pressable>
  );
}
