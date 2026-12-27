import vue from '@vitejs/plugin-vue'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: false,
    clearMocks: true,
    restoreMocks: true,
    mockReset: true,
    allowOnly: false,
    passWithNoTests: false,
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['packages/*/tests/**/*.test.ts', 'tests/integration/**/*.test.ts'],
          exclude: [...configDefaults.exclude, 'packages/ui/tests/**/*.test.ts'],
          css: {
            include: [/\/tests\/fixtures\/projects\/.*\.(?:css|scss)(?:\?raw)?$/],
          },
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'website',
          environment: 'jsdom',
          include: ['apps/website/tests/**/*.test.ts'],
          setupFiles: ['./tests/setup/dialog.ts', './apps/website/tests/setup.ts'],
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['packages/ui/tests/**/*.test.ts'],
          setupFiles: ['./tests/setup/dialog.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      enabled: false,
      include: ['packages/*/src/**/*.{ts,vue}', 'apps/*/src/**/*.{ts,vue}'],
      exclude: ['**/*.d.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      clean: true,
    },
    experimental: {
      diagnostics: {
        environment: false,
        isolate: false,
      },
    },
  },
})
