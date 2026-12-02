import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En desarrollo, las llamadas a /api se redirigen a FastAPI.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
