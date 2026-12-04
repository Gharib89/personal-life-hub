import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // The native SQLite driver cannot load on Node: tests run the same database module on PowerSync's Node driver.
      '@powersync/react-native': fileURLToPath(
        new URL('./test-support/powersync-react-native.ts', import.meta.url),
      ),
      // Screens render through react-native-web, as the web build does.
      'react-native': 'react-native-web',
    },
  },
  test: {
    include: ['src/**/tests/**/*.test.{ts,tsx}'],
  },
});
