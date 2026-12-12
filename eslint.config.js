import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.wrangler/**',
      '**/coverage/**',
      'packages/server/src/generated/content.js',
      // Throwaway spike code (docs/coop.md → Durable Object spike), kept for reference.
      'scripts/raid-spike/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Lets `const { a, ...rest } = obj` drop a field.
    rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] },
  },
  {
    files: ['packages/client/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['packages/client/**/*.tsx'],
    ...reactHooks.configs.flat.recommended,
  },
  {
    files: ['*.{js,ts}', 'packages/*/*.{js,mjs,ts}', 'scripts/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    // The simulation must run on the server unchanged: no rendering, UI or DOM.
    files: ['packages/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'shared must not depend on rendering.' },
            { group: ['react', 'react-dom', 'react/*'], message: 'shared must not depend on UI.' },
            {
              group: ['@mes/client', '@mes/server'],
              message: 'shared must not import other packages.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
