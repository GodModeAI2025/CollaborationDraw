import { defineConfig } from 'vite'
import wasm from 'vite-plugin-wasm'

export default defineConfig({
  base: './',
  plugins: [wasm()],
  optimizeDeps: { exclude: ['@daviroo/iroh-web'] },
  build: { chunkSizeWarningLimit: 850 },
})
