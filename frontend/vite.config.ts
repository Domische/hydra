import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:8080" } },
  preview: { proxy: { "/api": "http://127.0.0.1:8080" } },
  // `@tldraw/assets` импортирует файлы через `?url`. Предварительная
  // оптимизация зависимостей не умеет такие импорты, поэтому отдаём
  // пакет как обычный исходник — Vite обработает `?url` сам.
  optimizeDeps: {
    exclude: ['@tldraw/assets'],
  },
  test: {
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
})
