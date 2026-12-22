import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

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
          css: {
            include: [/\/tests\/fixtures\/projects\/.*\.css(?:\?raw)?$/],
          },
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'website',
          environment: 'jsdom',
          include: ['apps/website/tests/**/*.test.ts'],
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
  },
})
