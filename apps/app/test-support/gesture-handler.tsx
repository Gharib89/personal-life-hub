// react-native-gesture-handler's entry loads its native module, which cannot load on Node: a stand-in for the
// exports the app uses. Gestures never fire in a test; the arranging they would do is driven through the same
// actions the buttons and screen-reader steps take.
import type { ReactNode } from 'react';
import { View } from 'react-native';

export function GestureHandlerRootView({
  children,
  style,
}: {
  children?: ReactNode;
  style?: object;
}) {
  return <View style={style}>{children}</View>;
}

export function GestureDetector({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function usePanGesture(_config: object): object {
  return {};
}
