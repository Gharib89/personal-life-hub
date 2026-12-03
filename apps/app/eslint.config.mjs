// ESLint here enforces one ADR 0013 rule: only core/api calls fetch. dependency-cruiser holds the import rules.
import tseslint from 'typescript-eslint';

const message = 'Only src/core/api calls fetch: use its client (ADR 0013).';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'dist/',
      'public/',
      '.expo/',
      'android/',
      'ios/',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message }],
      'no-restricted-properties': [
        'error',
        { object: 'globalThis', property: 'fetch', message },
        { object: 'window', property: 'fetch', message },
        { object: 'global', property: 'fetch', message },
        { object: 'self', property: 'fetch', message },
      ],
    },
  },
  {
    files: ['src/core/api/**'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
    },
  },
);
