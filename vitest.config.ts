import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@tests': fileURLToPath(new URL('./tests', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    css: false,
    /*
     * Vitest's 5s default was the real ceiling once pages became lazy chunks:
     * with 13 files transforming in parallel, the first assertion in a file
     * waits on an on-demand transform of the page module and the test was
     * killed before Testing Library's own retry window closed. See the
     * matching `asyncUtilTimeout` note in `tests/setup.ts`.
     *
     * Generous rather than unlimited — a deadlock still fails the run.
     */
    testTimeout: 20_000,
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'tests/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/mocks/**',
        'src/**/index.ts',
        'src/main.tsx',
      ],
    },
  },
})
