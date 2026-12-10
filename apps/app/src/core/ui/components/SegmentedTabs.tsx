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
  fill,
  testID,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  /** Stretches across its container, the tabs sharing its width equally. */
  fill?: boolean;
  testID?: string;
}) {
  const { colors, radius, control } = useTheme();
  return (
    <View
      testID={testID}
      role="tablist"
      style={{
        flexDirection: 'row',
        alignSelf: fill ? 'stretch' : 'flex-start',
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
          fill={fill}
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
  fill,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  fill?: boolean;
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
        flex: fill ? 1 : undefined,
        justifyContent: 'center',
        alignItems: fill ? 'center' : undefined,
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
