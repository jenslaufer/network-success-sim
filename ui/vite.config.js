import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Served next to the Bevy app as web/v2/ (nginx serves web/).
export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss()],
  build: { outDir: '../web/v2', emptyOutDir: true },
})
