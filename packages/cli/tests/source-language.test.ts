import { describe, expect, it } from 'vitest'
import { getSourceLanguageId } from '../src/source-language.js'

describe('getSourceLanguageId', () => {
  it.each([
    ['styles.css', 'css'],
    ['styles.CSS', 'css'],
    ['index.html', 'html'],
    ['index.HTML', 'html'],
    ['src/components/button.css', 'css'],
  ])('recognizes %s as %s', (filePath, expected) => {
    expect(getSourceLanguageId(filePath)).toBe(expected)
  })

  it.each(['styles.scss', 'component.vue', 'index.js', 'styles.css.map', 'README'])(
    'does not recognize unsupported file %s',
    (filePath) => {
      expect(getSourceLanguageId(filePath)).toBeUndefined()
    },
  )
})
