import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

import { sharedAlias } from './vitest.shared.ts'

export default defineConfig({
  resolve: {
    alias: sharedAlias
  },
  test: {
    coverage: {
      exclude: ['src/pages/api/**', '**/*.test.{ts,tsx}', '**/mocks/**'],
      include: ['src/**/*.{ts,tsx}', 'store/**/*.ts', '@ts/helpers.ts', '@ts/parsers.ts'],
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary', 'html'],
      reportsDirectory: 'coverage/frontend',
      thresholds: {
        branches: 95,
        functions: 95,
        lines: 95,
        statements: 95
      }
    },
    environment: 'jsdom',
    exclude: ['src/pages/api/**'],
    globals: false,
    include: ['src/**/*.test.{ts,tsx}', '@ts/tests/**/*.test.ts', 'store/**/*.test.ts'],
    name: 'frontend',
    setupFiles: [fileURLToPath(new URL('./vitest.setup.frontend.ts', import.meta.url))]
  }
})
