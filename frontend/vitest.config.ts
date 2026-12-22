import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Unit- und Komponententests (#185). Coverage-Schwelle für das Kartenmenü und die gespeicherten Ansichten (#188).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/kartenmenue/**', 'src/api/mapViewApi.ts'],
      exclude: ['src/kartenmenue/**/*.test.{ts,tsx}', 'src/kartenmenue/**/*.css'],
      thresholds: {
        lines: 80,
        branches: 80,
        functions: 80,
        statements: 80
      }
    }
  }
})
