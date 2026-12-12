import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, as chamadas /api vão para o back-end Java (porta 8080).
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
