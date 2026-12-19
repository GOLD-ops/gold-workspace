import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [vue()],
  build: {
    // Vite 5 does not force inlining with ?inline for these images.
    assetsInlineLimit: file => /\/(goldvale|moonlight)-preview\.webp$/.test(file) ? true : undefined,
  },
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } }
})
