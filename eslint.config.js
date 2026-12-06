import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'playwright-report',
    'test-results',
    'node_modules',
    'public/mockServiceWorker.js',
  ]),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },

  /* -----------------------------------------------------------------------
   * Architecture boundary
   *
   * Shared components stay generic: they may never import from features/.
   * A PaymentVerifyDialog belongs to its feature; a ConfirmActionDialog
   * belongs to components/feedback. This is what keeps the one component
   * library shared by both the admin console and the parent portal.
   * -------------------------------------------------------------------- */
  {
    files: ['src/components/**/*.{ts,tsx}', 'src/layouts/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '**/features/*'],
              message:
                'Shared components and layouts must stay generic — they cannot import from features/. Move the shared part into components/, or keep the component inside its feature. See plan.md §6.8.',
            },
          ],
        },
      ],
    },
  },

  /* -----------------------------------------------------------------------
   * Features must not import from each other — cross-feature reuse goes
   * through components/, lib/, api/ or types/.
   * -------------------------------------------------------------------- */
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*/'],
              message:
                'Features must not reach into sibling features. Promote shared code to components/, lib/, api/ or types/. See plan.md §6.8.',
            },
          ],
        },
      ],
    },
  },

  /* -----------------------------------------------------------------------
   * Finance safety — plan.md §11
   *
   * Fees, payments and dues are integers in PAISA. Floating point arithmetic
   * on money is a correctness bug, not a style preference, so parseFloat is
   * banned outright in application code.
   * -------------------------------------------------------------------- */
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.{test,spec}.{ts,tsx}', 'src/mocks/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'parseFloat',
          message:
            'Money is stored as integer paisa — floating point arithmetic on it is forbidden. Use lib/format.ts. See plan.md §11.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Number',
          property: 'parseFloat',
          message:
            'Money is stored as integer paisa — floating point arithmetic on it is forbidden. Use lib/format.ts. See plan.md §11.',
        },
      ],
    },
  },

  /* shadcn primitives are vendored: they export cva variants beside
   * components, which trips react-refresh. We do not hand-edit them. */
  {
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: {
      'react-refresh/only-export-components': 'off',
      'react-hooks/exhaustive-deps': 'off',
    },
  },

  /* Route configuration is a module of route objects, not components. */
  {
    files: ['src/app/router.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },

  /* Config and test files run in Node. */
  {
    files: ['*.config.{ts,js}', 'tests/**/*.{ts,tsx}', 'src/**/*.{test,spec}.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      'no-console': 'off',
      'react-refresh/only-export-components': 'off',
    },
  },
])
