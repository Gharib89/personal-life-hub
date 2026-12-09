import { View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Text } from './Text';

/**
 * The Morrow mark beside its name, with an optional muted line under it (the Latin name beside the Arabic one).
 * The mark is drawn at the geometry of docs/design/morrow-mark-light.svg in the mark's own colours, which are the
 * same in both schemes.
 */
export function Wordmark({
  name,
  subtitle,
}: {
  name: string;
  subtitle?: string;
}) {
  const { control, mark, space } = useTheme();
  const k = control.wordmark.size / control.wordmark.artboard;
  const box = (x: number, y: number, size: number, corner: number) => ({
    position: 'absolute' as const,
    start: x * k,
    top: y * k,
    width: size * k,
    height: size * k,
    borderRadius: corner * k,
  });
  const tile = (x: number, y: number, opacity?: number) => (
    <View
      testID="wordmark-tile"
      style={{ ...box(x, y, 12, 3.5), backgroundColor: mark.tile, opacity }}
    />
  );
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
          backgroundColor: mark.square,
        }}
      >
        {tile(11, 11)}
        {tile(25, 11, mark.fadedTile)}
        {tile(11, 25, mark.fadedTile)}
        <View
          testID="wordmark-sun"
          style={{ ...box(24.5, 24.5, 13, 6.5), backgroundColor: mark.sun }}
        />
      </View>
      <View>
        <Text
          variant="heading"
          style={{
            fontSize: control.wordmark.size * control.wordmark.name,
            letterSpacing: control.wordmark.tracking,
          }}
        >
          {name}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
