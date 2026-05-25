import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/mythonos-api': {
        target: 'http://localhost:3900',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/mythonos-api/, ''),
      }
    }
  }
})
