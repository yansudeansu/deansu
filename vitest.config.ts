import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['packages/*/tests/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    globals: false,
    clearMocks: true,
    restoreMocks: true,
    mockReset: true,
    allowOnly: false,
    passWithNoTests: false,
    css: {
      include: [/\/tests\/fixtures\/projects\/.*\.css(?:\?raw)?$/],
    },
    coverage: {
      provider: 'v8',
      enabled: false,
      include: ['packages/*/src/**/*.ts'],
      exclude: ['**/*.d.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      clean: true,
    },
  },
})
