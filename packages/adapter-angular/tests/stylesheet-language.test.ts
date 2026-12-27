import { describe, expect, it } from 'vitest'
import { identifyStylesheetLanguage } from '../src/stylesheet-language.js'

describe('Recognized stylesheet languages', () => {
  it.each([
    ['./card.css', 'css'],
    ['./card.scss', 'scss'],
    ['./card.sass', 'sass'],
    ['./card.less', 'less'],
    ['./card.styl', 'stylus'],
    ['./card.stylus', 'stylus'],
  ])('identifies %s as %s', (specifier, languageId) => {
    expect(identifyStylesheetLanguage(specifier)).toBe(languageId)
  })
})

describe('Case-insensitive stylesheet extensions', () => {
  it.each([
    ['./card.CSS', 'css'],
    ['./card.ScSs', 'scss'],
    ['./card.SASS', 'sass'],
    ['./card.LeSs', 'less'],
    ['./card.STYL', 'stylus'],
    ['./card.StYlUs', 'stylus'],
  ])('identifies %s as %s', (specifier, languageId) => {
    expect(identifyStylesheetLanguage(specifier)).toBe(languageId)
  })
})

describe('Stylesheet resource path formats', () => {
  it.each([
    ['card.css', 'css'],
    ['../shared/card.scss', 'scss'],
    ['/assets/card.sass', 'sass'],
    ['@styles/card.less', 'less'],
    ['https://example.com/card.css', 'css'],
    ['//example.com/card.scss', 'scss'],
    ['file:///styles/card.css', 'css'],
    ['C:\\styles\\card.css', 'css'],
    ['./card.module.css', 'css'],
    ['./card.module.scss', 'scss'],
    ['./🎨.css', 'css'],
    ['./folder.with.dots/card.css', 'css'],
  ])('identifies %s as %s', (specifier, languageId) => {
    expect(identifyStylesheetLanguage(specifier)).toBe(languageId)
  })
})

describe('Stylesheet query strings and fragments', () => {
  it.each([
    ['./card.css?inline', 'css'],
    ['./card.scss?v=2', 'scss'],
    ['./card.sass#theme', 'sass'],
    ['./card.less?raw#theme', 'less'],
    ['./card.styl#theme?raw', 'stylus'],
    ['./card.stylus?file=other.css', 'stylus'],
    ['./card.CSS?raw', 'css'],
    ['./card.css?', 'css'],
    ['./card.css#', 'css'],
    ['./card.css?value=first\nsecond', 'css'],
  ])('identifies %s as %s', (specifier, languageId) => {
    expect(identifyStylesheetLanguage(specifier)).toBe(languageId)
  })
})

describe('Unrecognized stylesheet languages', () => {
  it.each([
    '',
    ' ',
    './card',
    './card.txt',
    './card.html',
    './card.ts',
    './card.css.map',
    './card.scss.bak',
    './card.css/',
    './card.css/child',
    './folder.css/card',
    './card.',
    'css',
    './card?file=theme.css',
    './card#theme.scss',
    './card.txt?file=theme.css',
    './card.css ',
    './card%2Ecss',
    '?file=theme.css',
    '#theme.css',
  ])('returns no language for %s', (specifier) => {
    expect(identifyStylesheetLanguage(specifier)).toBeUndefined()
  })
})
