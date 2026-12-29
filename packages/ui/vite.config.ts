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
      entry: {
        index: resolve(import.meta.dirname, 'src/library.ts'),
        editor: resolve(import.meta.dirname, 'src/editor-library.ts'),
      },
      formats: ['es'],
      cssFileName: 'styles',
    },
    sourcemap: true,
    rolldownOptions: {
      external: ['vue', /^@codemirror\//, /^@lezer\//, '@replit/codemirror-lang-svelte'],
    },
  },
})
