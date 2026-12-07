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
