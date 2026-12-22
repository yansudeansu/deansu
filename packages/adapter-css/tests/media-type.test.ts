import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { getRequiredMediaType } from '../src/media-type.js'

function parseMediaPrelude(query: string) {
  const stylesheet = parse(`@media ${query} { .card {} }`)

  if (stylesheet.type !== 'StyleSheet') {
    throw new Error('Expected a CSS stylesheet')
  }

  const node = stylesheet.children.toArray()[0]

  if (node?.type !== 'Atrule') {
    throw new Error('Expected a media at-rule')
  }

  return node.prelude
}

describe('getRequiredMediaType', () => {
  it.each([
    ['screen', 'screen'],
    ['print', 'print'],
    ['SCREEN', 'screen'],
    ['only screen', 'screen'],
    ['screen and (min-width: 600px)', 'screen'],
    ['print and (color)', 'print'],
    ['screen /* comment */ and (color)', 'screen'],
    ['screen, screen and (color)', 'screen'],
    ['print, only print', 'print'],
    [String.raw`\73 creen`, 'screen'],
  ])('extracts the required media type from %s', (query, expected) => {
    expect(getRequiredMediaType(parseMediaPrelude(query))).toBe(expected)
  })

  it.each([
    'all',
    'speech',
    'not screen',
    'not print',
    'not screen and (color)',
    'screen, print',
    'screen, all',
    'screen, (color)',
    'screen, not print',
    '(min-width: 600px)',
    '(width > 30rem)',
    'not (color)',
  ])('does not infer an exclusive media type from %s', (query) => {
    expect(getRequiredMediaType(parseMediaPrelude(query))).toBeUndefined()
  })

  it('does not infer a media type from a raw prelude', () => {
    expect(getRequiredMediaType({ type: 'Raw', value: 'screen' })).toBeUndefined()
  })

  it('does not infer a media type from a missing prelude', () => {
    expect(getRequiredMediaType(null)).toBeUndefined()
  })

  it('does not interpret other at-rule preludes as media queries', () => {
    const stylesheet = parse('@supports (display: grid) { .card {} }')

    if (stylesheet.type !== 'StyleSheet') {
      throw new Error('Expected a CSS stylesheet')
    }

    const node = stylesheet.children.toArray()[0]

    if (node?.type !== 'Atrule') {
      throw new Error('Expected a supports at-rule')
    }

    expect(getRequiredMediaType(node.prelude)).toBeUndefined()
  })
})
