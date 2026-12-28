import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

export default defineConfig([
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.turbo/**',
      '**/storybook-static/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  {
    rules: {
      'no-plusplus': 'error',
    },
  },
  {
    files: ['**/*.vue'],
    extends: [vue.configs['flat/recommended-error'], eslintConfigPrettier],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        sourceType: 'module',
        extraFileExtensions: ['.vue'],
      },
      globals: globals.browser,
    },
    rules: {
      'vue/component-name-in-template-casing': [
        'error',
        'kebab-case',
        { registeredComponentsOnly: false },
      ],
    },
  },
  {
    files: [
      'apps/website/src/**/*.ts',
      'apps/website/tests/**/*.ts',
      'apps/storybook/stories/**/*.ts',
      'apps/storybook/.storybook/preview.ts',
      'apps/storybook/.storybook/manager.ts',
      'apps/storybook/.storybook/ThemedDocsContainer.ts',
      'packages/ui/src/**/*.ts',
      'packages/ui/tests/**/*.ts',
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['apps/website/src/**/*.{ts,vue}'],
    languageOptions: {
      globals: {
        __DEANSU_DEPLOYMENT_ENVIRONMENT__: 'readonly',
      },
    },
  },
])
