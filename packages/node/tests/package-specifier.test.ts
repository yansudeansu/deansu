import { describe, expect, it } from 'vitest'
import { parsePackageSpecifier } from '../src/package-specifier.js'

describe('parsePackageSpecifier', () => {
  it.each([
    ['bootstrap', 'bootstrap', '.'],
    ['bootstrap/dist/bootstrap.css', 'bootstrap', './dist/bootstrap.css'],
    ['@deansu/ui', '@deansu/ui', '.'],
    ['@deansu/ui/styles.css', '@deansu/ui', './styles.css'],
    ['@deansu/ui/tokens/colors', '@deansu/ui', './tokens/colors'],
  ])('parses %s', (specifier, packageName, subpath) => {
    expect(parsePackageSpecifier(specifier)).toEqual({
      packageName,
      subpath,
    })
  })

  it.each([
    '',
    './styles.css',
    '../styles.css',
    '/styles.css',
    '//example.com/styles.css',
    'https://example.com/styles.css',
    'file:///styles.css',
    'node:fs',
    '~bootstrap/styles.css',
    '#styles',
    '@scope',
    '@/styles.css',
    '@scope/',
    'package/',
    'package//styles.css',
    'package/../styles.css',
    'package/./styles.css',
    'package/node_modules/styles.css',
    'package/%2e%2e/styles.css',
    'package/styles.css?raw',
    'package/styles.css#fragment',
    'package/my styles.css',
    'package\\styles.css',
  ])('rejects unsupported specifier %s', (specifier) => {
    expect(parsePackageSpecifier(specifier)).toBeUndefined()
  })
})
