import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  build: {
    license: {
      fileName: 'bundled-licenses.json',
    },
    lib: {
      entry: resolve(import.meta.dirname, 'src/library.ts'),
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'styles',
    },
    sourcemap: true,
    rolldownOptions: {
      external: ['vue'],
    },
  },
})
