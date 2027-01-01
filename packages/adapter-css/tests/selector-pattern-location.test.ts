import type { SourceLocation } from '@deansu/contracts'
import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'
import { extractSelectorPattern } from '../src/selector-pattern.js'
import { createCssSourceReader } from '../src/source.js'

const uri = 'file:///selectors.css'

function fixture(content: string) {
  const node = parse(content, {
    context: 'selector',
    positions: true,
  })

  if (node.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  const source = createCssSourceReader({
    uri,
    languageId: 'css',
    content,
  })

  const pattern = extractSelectorPattern(node, source)

  function text(location: SourceLocation | undefined) {
    if (!location) {
      throw new Error('Expected a source location')
    }

    expect(location.uri).toBe(uri)

    return content.slice(location.range.start.offset, location.range.end.offset)
  }

  return { pattern, text, node }
}

describe('Normalized selector source locations', () => {
  it.each([
    '*',
    'button',
    '.card',
    '#example',
    ':root',
    ':hover',
    '[disabled]',
    '[type="text" i]',
    ':first-child',
    ':nth-child(2n+1)',
    String.raw`.status\-message`,
  ])('preserves the authored constraint %s', (selector) => {
    const { pattern, text } = fixture(selector)

    expect(text(pattern?.[0]?.location)).toBe(selector)
    expect(text(pattern?.[0]?.tests[0]?.location)).toBe(selector)
    expect(pattern?.[0]).not.toHaveProperty('combinatorLocation')
  })

  it('preserves individual constraints in a compound', () => {
    const selector = 'button.card#example[disabled]:hover'
    const { pattern, text } = fixture(selector)

    expect(text(pattern?.[0]?.location)).toBe(selector)
    expect(pattern?.[0]?.tests.map((test) => text(test.location))).toEqual([
      'button',
      '.card',
      '#example',
      '[disabled]',
      ':hover',
    ])
  })

  it.each(['>', '+', '~'])('preserves explicit combinator %s', (combinator) => {
    const { pattern, text } = fixture(`.card ${combinator} button`)

    expect(text(pattern?.[0]?.location)).toBe('.card')
    expect(text(pattern?.[1]?.location)).toBe('button')
    expect(text(pattern?.[1]?.combinatorLocation)).toBe(combinator)
  })

  it.each([' ', '   ', '\n  ', '\r\n', ' /* comment */ '])(
    'preserves the authored descendant separator %j',
    (separator) => {
      const { pattern, text } = fixture(`.card${separator}button`)

      expect(pattern?.[1]?.combinator).toBe('descendant')
      expect(text(pattern?.[1]?.combinatorLocation)).toBe(separator)
      expect(text(pattern?.[1]?.location)).toBe('button')
    },
  )

  it('preserves recursive functional selector locations', () => {
    const { pattern, text } = fixture('.card:not(:is(.disabled, main > button))')

    const outer = pattern?.[0]?.tests[1]

    if (outer?.kind !== 'functional') {
      throw new Error('Expected a functional constraint')
    }

    expect(text(outer.location)).toBe(':not(:is(.disabled, main > button))')

    const inner = outer.selectors[0]?.[0]?.tests[0]

    if (inner?.kind !== 'functional') {
      throw new Error('Expected a nested functional constraint')
    }

    expect(text(inner.location)).toBe(':is(.disabled, main > button)')
    expect(text(inner.selectors[0]?.[0]?.location)).toBe('.disabled')
    expect(text(inner.selectors[1]?.[0]?.location)).toBe('main')
    expect(text(inner.selectors[1]?.[1]?.combinatorLocation)).toBe('>')
    expect(text(inner.selectors[1]?.[1]?.tests[0]?.location)).toBe('button')
  })

  it('preserves filtered structural selector locations', () => {
    const { pattern, text } = fixture('p:nth-child(2 of .card > p, .active)')

    const test = pattern?.[0]?.tests[1]

    if (test?.kind !== 'structural' || test.selection.kind !== 'filtered') {
      throw new Error('Expected a filtered structural constraint')
    }

    expect(text(test.location)).toBe(':nth-child(2 of .card > p, .active)')
    expect(text(test.selection.selectors[0]?.[0]?.location)).toBe('.card')
    expect(text(test.selection.selectors[0]?.[1]?.combinatorLocation)).toBe('>')
    expect(text(test.selection.selectors[1]?.[0]?.location)).toBe('.active')
  })

  it('preserves UTF-16 offsets and multiline coordinates', () => {
    const { pattern, text } = fixture('.🎨\n  button')

    expect(text(pattern?.[0]?.location)).toBe('.🎨')
    expect(pattern?.[0]?.location?.range.end.offset).toBe(3)
    expect(text(pattern?.[1]?.location)).toBe('button')
    expect(pattern?.[1]?.location?.range.start).toMatchObject({
      offset: 6,
      line: 1,
      column: 2,
    })
  })

  it('does not fabricate locations without a source reader', () => {
    const { node } = fixture('.card > button')

    expect(extractSelectorPattern(node)).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'card' }],
      },
      {
        combinator: 'child',
        tests: [{ kind: 'type', name: 'button' }],
      },
    ])
  })

  it('does not partially normalize unsupported selectors', () => {
    expect(fixture('.card:focus').pattern).toBeUndefined()
  })
})
