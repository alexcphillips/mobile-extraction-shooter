import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Engines differ in the last bit of these, and a raid must run the same on all of them
// (docs/features/replays.md): the sim uses its own, from shared math.ts.
const OWN_MATH =
  "Use the sim's own math (shared math.ts: dsin, dcos, datan2, dexp, dlog, dpow, hypot): the engine's differs between runtimes.";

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
    // Rules written for the React Compiler, which this project doesn't use: they refuse
    // patterns that work here (a ref kept up to date during render, state reset at the
    // start of an effect). Off until the compiler is wanted; the hooks rules proper stay on.
    files: ['packages/client/**/*.tsx'],
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    files: [
      '*.{js,ts}',
      'packages/*/*.{js,mjs,ts}',
      'packages/*/src/**/*.test.mjs',
      'scripts/**/*.{js,mjs}',
    ],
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
  {
    // A raid is the same from the same seed and inputs (sim/determinism.test.ts), and comes
    // back from a checkpoint as it was: nothing in it is random but the raid's own rng, and
    // nothing reads the clock (time is the tick). A seed for looks, outside a raid: looks-seed.ts.
    files: ['packages/shared/src/{sim,net,world,nav,inventory}/**/*.ts'],
    // roads.ts is the map compiler's: it never runs in a raid.
    ignores: ['**/*.test.ts', 'packages/shared/src/world/roads.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: "Use the raid's rng (shared rng.ts)." },
        { object: 'Date', property: 'now', message: 'The sim counts ticks; it has no clock.' },
        {
          object: 'performance',
          property: 'now',
          message: 'The sim counts ticks; it has no clock.',
        },
        { object: 'Math', property: 'sin', message: OWN_MATH },
        { object: 'Math', property: 'cos', message: OWN_MATH },
        { object: 'Math', property: 'tan', message: OWN_MATH },
        { object: 'Math', property: 'asin', message: OWN_MATH },
        { object: 'Math', property: 'acos', message: OWN_MATH },
        { object: 'Math', property: 'atan', message: OWN_MATH },
        { object: 'Math', property: 'atan2', message: OWN_MATH },
        { object: 'Math', property: 'exp', message: OWN_MATH },
        { object: 'Math', property: 'expm1', message: OWN_MATH },
        { object: 'Math', property: 'log', message: OWN_MATH },
        { object: 'Math', property: 'log2', message: OWN_MATH },
        { object: 'Math', property: 'log10', message: OWN_MATH },
        { object: 'Math', property: 'log1p', message: OWN_MATH },
        { object: 'Math', property: 'pow', message: OWN_MATH },
        { object: 'Math', property: 'cbrt', message: OWN_MATH },
        { object: 'Math', property: 'sinh', message: OWN_MATH },
        { object: 'Math', property: 'cosh', message: OWN_MATH },
        { object: 'Math', property: 'tanh', message: OWN_MATH },
        { object: 'Math', property: 'hypot', message: OWN_MATH },
      ],
    },
  },
  {
    // A promise nobody waits for is a database write that may not have happened, or an
    // error nobody hears. Mark one left to run on purpose with `void`.
    files: ['packages/server/src/**/*.ts', 'packages/raid/src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
  prettier,
);
