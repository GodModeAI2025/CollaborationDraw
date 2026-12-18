import { defineConfig } from 'vite'
import wasm from 'vite-plugin-wasm'
import { pdfAssets } from './scripts/pdf-assets.js'

export default defineConfig({
  base: './',
  plugins: [wasm(), pdfAssets()],
  optimizeDeps: { exclude: ['@daviroo/iroh-web', 'pdfjs-dist'] },
  build: { chunkSizeWarningLimit: 850 },
})
