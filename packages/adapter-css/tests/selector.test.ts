import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { parseCssDocument } from '../src/parser.js'
import { normalizeSelectors } from '../src/selector.js'
import { createCssSourceReader } from '../src/source.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

function getFirstRule(document: SourceDocument) {
  const rule = parseCssDocument(document).stylesheet?.children.toArray()[0]

  if (rule?.type !== 'Rule') {
    throw new Error('Expected a CSS rule')
  }

  return rule
}

describe('normalizeSelectors', () => {
  it('normalizes top-level selectors with accurate source locations', () => {
    const document = createDocument('/* 🎨 */\r\n.button, :is(.link, .card) { color: red; }')

    const rule = getFirstRule(document)
    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document))

    expect(selectors).toEqual([
      {
        text: '.button',
        location: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 0, offset: 10 },
            end: { line: 1, column: 7, offset: 17 },
          },
        },
        specificity: [0, 1, 0],
        subject: { pseudoElement: null },
        provenance: { kind: 'authored' },
      },
      {
        text: ':is(.link, .card)',
        location: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 9, offset: 19 },
            end: { line: 1, column: 26, offset: 36 },
          },
        },
        specificity: [0, 1, 0],
        subject: { pseudoElement: null },
        provenance: { kind: 'authored' },
      },
    ])
  })

  it('preserves original selector formatting', () => {
    const document = createDocument('.button  >  .icon { color: red; }')
    const rule = getFirstRule(document)

    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document))

    expect(selectors.map((selector) => selector.text)).toEqual(['.button  >  .icon'])
    expect(selectors.map((selector) => selector.specificity)).toEqual([[0, 2, 0]])
    expect(selectors.map((selector) => selector.subject)).toEqual([{ pseudoElement: null }])
  })

  it('preserves nesting selectors without expanding them', () => {
    const document = createDocument('.button { &:hover { color: red; } }')
    const parent = getFirstRule(document)
    const nested = parent.block.children.toArray()[0]

    if (nested?.type !== 'Rule') {
      throw new Error('Expected a nested CSS rule')
    }

    const source = createCssSourceReader(document)
    const parentSelectors = normalizeSelectors(parent.prelude, source)

    const selectors = normalizeSelectors(
      nested.prelude,
      source,
      parentSelectors.map((selector) => selector.specificity),
    )

    expect(selectors).toEqual([
      {
        text: '&:hover',
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: 10, offset: 10 },
            end: { line: 0, column: 17, offset: 17 },
          },
        },
        specificity: [0, 2, 0],
        subject: {},
        provenance: { kind: 'authored' },
      },
    ])
  })

  it('preserves selectors with unsupported specificity', () => {
    const document = createDocument(':custom(.button) { color: red; }')
    const rule = getFirstRule(document)

    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document))

    expect(selectors).toEqual([
      {
        text: ':custom(.button)',
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 16, offset: 16 },
          },
        },
        provenance: { kind: 'authored' },
      },
    ])
  })

  it('preserves individual subject constraints in selector lists', () => {
    const document = createDocument('.container > button#submit, input::before { color: red; }')

    const rule = getFirstRule(document)
    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document))

    expect(selectors.map((selector) => selector.subject)).toEqual([
      {
        typeName: 'button',
        id: 'submit',
        pseudoElement: null,
      },
      {
        typeName: 'input',
        pseudoElement: 'before',
      },
    ])
  })

  it('does not fabricate subject information for unsupported pseudo-elements', () => {
    const document = createDocument('.button::part(icon) { color: red; }')
    const rule = getFirstRule(document)

    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document))

    expect(selectors[0]?.text).toBe('.button::part(icon)')
    expect(selectors[0]?.subject).toBeUndefined()
  })

  it('does not normalize raw selector preludes', () => {
    const document = createDocument('???')

    expect(
      normalizeSelectors({ type: 'Raw', value: document.content }, createCssSourceReader(document)),
    ).toEqual([])
  })
})

describe('createCssSourceReader', () => {
  it('rejects nodes without source locations', () => {
    const document = createDocument('???')
    const readSource = createCssSourceReader(document)

    expect(() => readSource.read({ type: 'Raw', value: document.content })).toThrow(
      'Missing source location for CSS node: Raw',
    )
  })
})
