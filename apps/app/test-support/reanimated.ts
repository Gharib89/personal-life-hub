// react-native-reanimated's module build cannot load on Node: a stand-in for the exports the app uses. A shared
// value is a plain box and an animated style is its function's result, so a card renders where it rests.
import { useRef } from 'react';
import { View } from 'react-native';

export function useSharedValue<T>(initial: T): { value: T } {
  return useRef({ value: initial }).current;
}

export function useAnimatedStyle<T>(style: () => T): T {
  return style();
}

export default { View };
