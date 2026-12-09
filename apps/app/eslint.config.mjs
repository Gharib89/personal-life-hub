// ESLint here enforces two ADR 0013 rules: only core/api calls fetch, and every
// string a screen shows goes through useI18n's t. dependency-cruiser holds the import rules.
import tseslint from 'typescript-eslint';

const message = 'Only src/core/api calls fetch: use its client (ADR 0013).';

// Text a user sees: JSX text, or a string or template literal (alone or as a
// branch of `? :`, `&&` or `||`) that is a JSX child or a visible prop's value.
// Only text holding a letter counts, so separators and templates built from t()
// pass; testID, style, keys and other props are not checked.
const untranslated =
  "Screen text goes through useI18n's t, with a key in en.ts and ar.ts (ADR 0013).";
const visibleProp =
  'JSXAttribute[name.name=/^(label|title|subtitle|body|placeholder|retryLabel|closeLabel|aria-label|accessibilityLabel|accessibilityHint)$/]';
const text =
  'Literal[value=/\\p{L}/u], TemplateLiteral:has(> TemplateElement[value.raw=/\\p{L}/u])';
// The selectors for text inside `parent`, alone or as a branch. esquery matches
// no child combinator nested in :matches, so each path is spelled out.
const shownIn = (parent) =>
  `${parent} > :matches(${text}), ${parent} > :matches(ConditionalExpression, LogicalExpression) > :matches(${text})`;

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
    // The kit page is a development build's tool, never shown to a User.
    ignores: ['src/**/tests/**', 'src/core/ui/KitPage.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXText[value=/\\p{L}/u]', message: untranslated },
        {
          selector: shownIn(
            ':matches(JSXElement, JSXFragment) > JSXExpressionContainer',
          ),
          message: untranslated,
        },
        {
          selector: `${visibleProp} > :matches(${text}), ${shownIn(`${visibleProp} > JSXExpressionContainer`)}`,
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
