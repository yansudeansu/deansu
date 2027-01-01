import type { SelectorAttributeOperator } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchesAttributeValue } from '../src/attribute-value-match.js'

describe('matchesAttributeValue', () => {
  it.each([
    ['active', '=', 'active', true],
    ['inactive', '=', 'active', false],
    ['', '=', '', true],
    ['active', '=', '', false],
    ['button primary', '~=', 'button', true],
    ['button-primary', '~=', 'button', false],
    ['button\tprimary', '~=', 'primary', true],
    ['button\nprimary', '~=', 'primary', true],
    ['button\fprimary', '~=', 'primary', true],
    ['button\rprimary', '~=', 'primary', true],
    ['button\u00a0primary', '~=', 'primary', false],
    ['button\vprimary', '~=', 'primary', false],
    ['button primary', '~=', 'button primary', false],
    ['', '~=', '', false],
    [' button ', '~=', '', false],
    ['en', '|=', 'en', true],
    ['en-US', '|=', 'en', true],
    ['english', '|=', 'en', false],
    ['en_US', '|=', 'en', false],
    ['', '|=', '', true],
    ['-example', '|=', '', true],
    ['example', '|=', '', false],
    ['https://example.com', '^=', 'https:', true],
    ['http://example.com', '^=', 'https:', false],
    ['document.pdf', '$=', '.pdf', true],
    ['document.pdf.txt', '$=', '.pdf', false],
    ['example-document', '*=', 'document', true],
    ['example-document', '*=', 'image', false],
    ['example', '^=', '', false],
    ['example', '$=', '', false],
    ['example', '*=', '', false],
    ['', '^=', '', false],
    ['', '$=', '', false],
    ['', '*=', '', false],
  ] satisfies readonly [string, SelectorAttributeOperator, string, boolean][])(
    'compares %j %s %j as %s',
    (actual, operator, expected, matches) => {
      expect(matchesAttributeValue(actual, operator, expected, false)).toBe(matches)
    },
  )

  it.each([
    ['TEXT', '=', 'text'],
    ['BUTTON PRIMARY', '~=', 'primary'],
    ['EN-us', '|=', 'en'],
    ['HTTPS://example.com', '^=', 'https:'],
    ['document.PDF', '$=', '.pdf'],
    ['example-DOCUMENT', '*=', 'document'],
  ] satisfies readonly [string, SelectorAttributeOperator, string][])(
    'supports ASCII case-insensitive comparison for %j %s %j',
    (actual, operator, expected) => {
      expect(matchesAttributeValue(actual, operator, expected, true)).toBe(true)

      expect(matchesAttributeValue(actual, operator, expected, false)).toBe(false)
    },
  )

  it.each([
    ['Ä', 'ä'],
    ['Ö', 'ö'],
    ['É', 'é'],
    ['İ', 'i'],
    ['K', 'k'],
    ['ſ', 's'],
  ])('does not apply Unicode case folding to %s and %s', (actual, expected) => {
    expect(matchesAttributeValue(actual, '=', expected, true)).toBe(false)
  })

  it('preserves identical non-ASCII characters', () => {
    expect(matchesAttributeValue('ÄBC', '=', 'Äbc', true)).toBe(true)
  })
})
