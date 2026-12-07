import { Text } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';

// Vitest resolves `@expo/vector-icons/Feather` here (vitest.config.mts): the package ships untranspiled JSX and
// loads its font through expo-font, neither of which runs on Node. The stand-in renders an empty glyph tagged
// `icon-<name>`, with the style the kit's Icon passes, so tests can see which glyph it chose and whether it
// mirrored, and no glyph name leaks into a test's textContent.
export default function Feather({
  name,
  size,
  color,
  style,
}: {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text testID={`icon-${name}`} style={[{ fontSize: size, color }, style]} />
  );
}
