import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      // The native SQLite driver cannot load on Node: tests run the same database module on PowerSync's Node driver.
      {
        find: '@powersync/react-native',
        replacement: fileURLToPath(
          new URL('./test-support/powersync-react-native.ts', import.meta.url),
        ),
      },
      // The icon font cannot load on Node: a stand-in renders each glyph as an empty, tagged element.
      {
        find: '@expo/vector-icons/Feather',
        replacement: fileURLToPath(
          new URL('./test-support/feather.tsx', import.meta.url),
        ),
      },
      // The `expo` package cannot load on Node either: a stand-in exports the reload core/i18n calls.
      {
        find: /^expo$/,
        replacement: fileURLToPath(
          new URL('./test-support/expo.ts', import.meta.url),
        ),
      },
      // expo-constants reads the native manifest: a stand-in carries the app version.
      {
        find: 'expo-constants',
        replacement: fileURLToPath(
          new URL('./test-support/expo-constants.ts', import.meta.url),
        ),
      },
      // expo-location's native module cannot load on Node: a stand-in a test grants or withdraws permission on.
      {
        find: 'expo-location',
        replacement: fileURLToPath(
          new URL('./test-support/expo-location.ts', import.meta.url),
        ),
      },
      // Gesture Handler's entry loads its native module: a stand-in renders the detectors as their children.
      {
        find: 'react-native-gesture-handler',
        replacement: fileURLToPath(
          new URL('./test-support/gesture-handler.tsx', import.meta.url),
        ),
      },
      // Reanimated's module build cannot load on Node: a stand-in keeps each animated view where it rests.
      {
        find: 'react-native-reanimated',
        replacement: fileURLToPath(
          new URL('./test-support/reanimated.ts', import.meta.url),
        ),
      },
      {
        find: 'react-native-safe-area-context',
        replacement: fileURLToPath(
          new URL('./test-support/safe-area-context.ts', import.meta.url),
        ),
      },
      // Screens render through react-native-web, as the web build does, so core/ui reads the layout direction
      // the way the web build does too.
      { find: /^(.*\/lib\/direction)$/, replacement: '$1.web' },
      { find: 'react-native', replacement: 'react-native-web' },
    ],
  },
  test: {
    include: ['src/**/tests/**/*.test.{ts,tsx}'],
  },
});
