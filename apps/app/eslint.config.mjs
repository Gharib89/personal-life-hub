// ESLint here enforces two ADR 0013 rules: only core/api calls fetch, and every
// string a screen shows goes through useI18n's t. dependency-cruiser holds the import rules.
import tseslint from 'typescript-eslint';

const message = 'Only src/core/api calls fetch: use its client (ADR 0013).';

// A string literal a user sees: JSX text, a literal or template child, or the
// value of a visible prop. testID, style, keys and other props are not flagged.
const untranslated =
  "Screen text goes through useI18n's t, with a key in en.ts and ar.ts (ADR 0013).";
const visibleProp =
  'JSXAttribute[name.name=/^(label|title|placeholder|aria-label|accessibilityLabel|accessibilityHint)$/]';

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
    files: ['src/**/*.tsx'],
    ignores: ['src/**/tests/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXText[value=/\\S/]', message: untranslated },
        {
          selector:
            ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > :matches(Literal[value=/\\S/], TemplateLiteral)',
          message: untranslated,
        },
        {
          selector: `${visibleProp} > Literal, ${visibleProp} > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
          message: untranslated,
        },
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
