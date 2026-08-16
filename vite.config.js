import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxyxDLPIGBBz3Q6BO6sScJWZ-uZ652BwHn28YVgjORbfwo1i5Vk85jR5B-yAoMU6jmg/exec'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: APPS_SCRIPT_URL,
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
})
