// react-native-safe-area-context's entry cannot load on Node: a stand-in gives every screen zero insets, as a
// browser window has, unless a test or the shell's layout provides others through the context.
import { createContext, useContext } from 'react';

const NONE = { top: 0, bottom: 0, left: 0, right: 0 };

export const SafeAreaInsetsContext = createContext<typeof NONE | null>(null);

export const useSafeAreaInsets = () =>
  useContext(SafeAreaInsetsContext) ?? NONE;
