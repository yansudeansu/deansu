import { describe, expect, it } from 'vitest'
import { getSourceLanguageId, getSourceLanguageIdFromExtension } from '../src/source-language.js'

describe('getSourceLanguageId', () => {
  it.each([
    ['styles.css', 'css'],
    ['styles.CSS', 'css'],
    ['styles.scss', 'scss'],
    ['styles.SCSS', 'scss'],
    ['styles.sass', 'sass'],
    ['styles.SASS', 'sass'],
    ['styles.less', 'less'],
    ['styles.LESS', 'less'],
    ['index.html', 'html'],
    ['index.HTML', 'html'],
    ['src/components/button.css', 'css'],
    ['src\\components\\button.css', 'css'],
    ['src.with.dot/component.vue', 'vue'],
    ['component.js', 'javascript'],
    ['component.JS', 'javascript'],
    ['component.jsx', 'javascriptreact'],
    ['component.JSX', 'javascriptreact'],
    ['component.tsx', 'typescriptreact'],
    ['component.TSX', 'typescriptreact'],
    ['component.ts', 'typescript'],
    ['component.TS', 'typescript'],
    ['card.component.ts', 'typescript'],
    ['component.vue', 'vue'],
    ['component.VUE', 'vue'],
    ['component.svelte', 'svelte'],
    ['component.SVELTE', 'svelte'],
  ])('recognizes %s as %s', (filePath, expected) => {
    expect(getSourceLanguageId(filePath)).toBe(expected)
  })

  it.each(['index.js.map', 'styles.css.map', 'README', '.css', 'folder.css/README'])(
    'does not recognize unsupported file %s',
    (filePath) => {
      expect(getSourceLanguageId(filePath)).toBeUndefined()
    },
  )
})

describe('getSourceLanguageIdFromExtension', () => {
  it.each([
    ['.css', 'css'],
    ['.scss', 'scss'],
    ['.sass', 'sass'],
    ['.less', 'less'],
    ['.html', 'html'],
    ['.js', 'javascript'],
    ['.jsx', 'javascriptreact'],
    ['.tsx', 'typescriptreact'],
    ['.ts', 'typescript'],
    ['.vue', 'vue'],
    ['.svelte', 'svelte'],
  ])('recognizes the extension %s case-insensitively', (extension, expected) => {
    expect(getSourceLanguageIdFromExtension(extension)).toBe(expected)
    expect(getSourceLanguageIdFromExtension(extension.toUpperCase())).toBe(expected)
  })

  it.each(['', '.', '.js.map', 'css', 'styles.css', '.css.map'])(
    'rejects unsupported extension %s',
    (extension) => {
      expect(getSourceLanguageIdFromExtension(extension)).toBeUndefined()
    },
  )
})
