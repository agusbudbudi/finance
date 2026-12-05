import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    rules: {
      // Handled by the TypeScript-aware rule below.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_' }],
      // Legacy code (stores, import services) still uses `any`; keep it visible without failing lint.
      '@typescript-eslint/no-explicit-any': 'warn',
      // Fast-refresh hint only. Shared modules also export constants/helpers next to components.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Drawers reset their form state when they open; flagged by the React Compiler rules.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
