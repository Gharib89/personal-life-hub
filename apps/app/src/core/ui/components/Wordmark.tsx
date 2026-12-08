import { View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Text } from './Text';

/**
 * The Morrow mark beside its name, with an optional muted line under it (the Latin name beside the Arabic one).
 * The mark is drawn from tokens at the geometry of docs/design/morrow-mark-light.svg, so it follows the device's
 * light or dark palette.
 */
export function Wordmark({
  name,
  subtitle,
}: {
  name: string;
  subtitle?: string;
}) {
  const { colors, control, space } = useTheme();
  const k = control.wordmark.size / control.wordmark.artboard;
  const bar = (x: number, y: number, width: number, height: number) => ({
    position: 'absolute' as const,
    start: x * k,
    top: y * k,
    width: width * k,
    height: height * k,
    borderRadius: (height / 2) * k,
    backgroundColor: colors.onInverse,
  });
  return (
    <View
      accessible
      role="img"
      accessibilityLabel={name}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
    >
      <View
        testID="wordmark-mark"
        style={{
          width: control.wordmark.size,
          height: control.wordmark.size,
          borderRadius: 12 * k,
          backgroundColor: colors.inverse,
        }}
      >
        <View
          testID="wordmark-sun"
          style={{
            position: 'absolute',
            start: 12 * k,
            top: 19 * k,
            width: 24 * k,
            height: 12 * k,
            borderTopStartRadius: 12 * k,
            borderTopEndRadius: 12 * k,
            backgroundColor: colors.highlight,
          }}
        />
        <View testID="wordmark-horizon" style={bar(8, 33, 32, 3)} />
        <View
          testID="wordmark-bar"
          style={{ ...bar(14, 38.5, 20, 2.5), opacity: 0.6 }}
        />
      </View>
      <View>
        <Text variant="heading">{name}</Text>
        {subtitle ? (
          <Text variant="caption" tone="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
