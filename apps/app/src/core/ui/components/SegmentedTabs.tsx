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
  fill,
  label,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  testID?: string;
  /** Stretches to its container's width, each tab taking an equal share, instead of sizing to its tabs. */
  fill?: boolean;
  /** The group's accessible name, for a screen reader, when no caption names it. */
  label?: string;
}) {
  const { colors, radius, control } = useTheme();
  return (
    <View
      testID={testID}
      role="tablist"
      aria-label={label}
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
          fill={fill}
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
  fill,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  fill?: boolean;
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
        ...(fill ? { flex: 1, alignItems: 'center' } : null),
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
