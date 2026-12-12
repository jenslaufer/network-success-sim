import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Built into web/ next to web/reports/ (nginx serves web/); the Makefile clears old assets.
export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss()],
  build: { outDir: '../web', emptyOutDir: false },
  test: { environment: 'node' },
})
