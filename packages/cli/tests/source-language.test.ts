import { describe, expect, it } from 'vitest'
import { getSourceLanguageId } from '../src/source-language.js'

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

  it.each(['index.js', 'styles.css.map', 'README'])(
    'does not recognize unsupported file %s',
    (filePath) => {
      expect(getSourceLanguageId(filePath)).toBeUndefined()
    },
  )
})
