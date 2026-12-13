import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'localization', test: (id) =>
            id.includes('/node_modules/i18next/') || id.includes('/node_modules/react-i18next/') || id.endsWith('/locales/fr.json'),
          }],
        },
      },
    },
  },
  server: {
    proxy: Object.fromEntries(
      ['/api', '/docs', '/redoc', '/openapi.json'].map((prefix) => [prefix, 'http://127.0.0.1:8000']),
    ),
  },
})
