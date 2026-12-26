import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

const uiSource = resolve(import.meta.dirname, '../../packages/ui/src')

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^@deansu\/ui$/,
        replacement: resolve(uiSource, 'index.ts'),
      },
      {
        find: /^@deansu\/ui\/editor$/,
        replacement: resolve(uiSource, 'editor.ts'),
      },
      {
        find: /^@deansu\/ui\/styles\.css$/,
        replacement: resolve(uiSource, 'styles/index.css'),
      },
      {
        find: /^@deansu\/ui\/tokens\.css$/,
        replacement: resolve(uiSource, 'styles/tokens/index.css'),
      },
    ],
    dedupe: ['vue'],
  },
  server: {
    fs: {
      allow: [searchForWorkspaceRoot(import.meta.dirname)],
    },
  },
})
