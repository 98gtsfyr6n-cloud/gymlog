import { defineConfig } from 'vitest/config'

// Eigene Konfiguration, damit die Tests das PWA-Plugin aus vite.config.ts nicht laden.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
