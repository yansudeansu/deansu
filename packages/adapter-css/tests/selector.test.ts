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
        pseudos: [],
        attributes: [],
        combinators: [],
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
        pseudos: [
          {
            kind: 'pseudo-class',
            name: 'is',
            location: {
              uri: document.uri,
              range: {
                start: { line: 1, column: 9, offset: 19 },
                end: { line: 1, column: 26, offset: 36 },
              },
            },
            argument: {
              text: '.link, .card',
              location: {
                uri: document.uri,
                range: {
                  start: { line: 1, column: 13, offset: 23 },
                  end: { line: 1, column: 25, offset: 35 },
                },
              },
            },
          },
        ],
        attributes: [],
        combinators: [],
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
        pseudos: [
          {
            kind: 'pseudo-class',
            name: 'hover',
            location: {
              uri: document.uri,
              range: {
                start: { line: 0, column: 11, offset: 11 },
                end: { line: 0, column: 17, offset: 17 },
              },
            },
          },
        ],
        attributes: [],
        combinators: [],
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
        pseudos: [
          {
            kind: 'pseudo-class',
            name: 'custom',
            location: {
              uri: document.uri,
              range: {
                start: { line: 0, column: 0, offset: 0 },
                end: { line: 0, column: 16, offset: 16 },
              },
            },
            argument: {
              text: '.button',
              location: {
                uri: document.uri,
                range: {
                  start: { line: 0, column: 8, offset: 8 },
                  end: { line: 0, column: 15, offset: 15 },
                },
              },
            },
          },
        ],
        attributes: [],
        combinators: [],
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

describe('optional selector pattern normalization', () => {
  it('preserves selector patterns alongside selector syntax', () => {
    const document = createDocument('.button:hover { color: red; }')
    const rule = getFirstRule(document)
    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document), null, true)

    expect(selectors[0]).toMatchObject({
      text: '.button:hover',
      specificity: [0, 2, 0],
      pattern: [
        {
          combinator: null,
          tests: [{ kind: 'class', name: 'button' }, { kind: 'hover' }],
        },
      ],
      pseudos: [
        {
          kind: 'pseudo-class',
          name: 'hover',
        },
      ],
      attributes: [],
    })
  })

  it('preserves attribute syntax alongside normalized matching patterns', () => {
    const document = createDocument('.button[data-state="active"] { color: red; }')
    const rule = getFirstRule(document)
    const selectors = normalizeSelectors(rule.prelude, createCssSourceReader(document), null, true)

    expect(selectors[0]).toMatchObject({
      specificity: [0, 2, 0],
      attributes: [
        {
          name: 'data-state',
          matcher: '=',
          value: '"active"',
          flags: null,
        },
      ],
    })

    expect(selectors[0]?.pattern).toEqual([
      {
        combinator: null,
        location: {
          uri: 'file:///styles.css',
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 28, offset: 28 },
          },
        },
        tests: [
          {
            kind: 'class',
            name: 'button',
            location: {
              uri: 'file:///styles.css',
              range: {
                start: { line: 0, column: 0, offset: 0 },
                end: { line: 0, column: 7, offset: 7 },
              },
            },
          },
          {
            kind: 'attribute',
            location: {
              uri: 'file:///styles.css',
              range: {
                start: { line: 0, column: 7, offset: 7 },
                end: { line: 0, column: 28, offset: 28 },
              },
            },
            name: 'data-state',
            operator: '=',
            value: 'active',
            caseSensitivity: 'default',
          },
        ],
      },
    ])
  })

  it('does not create standalone patterns for nested selectors', () => {
    const document = createDocument('.button { &:hover { color: red; } }')
    const parent = getFirstRule(document)
    const nested = parent.block.children.toArray()[0]

    if (nested?.type !== 'Rule') {
      throw new Error('Expected a nested CSS rule')
    }

    const source = createCssSourceReader(document)
    const parents = normalizeSelectors(parent.prelude, source)

    const selectors = normalizeSelectors(
      nested.prelude,
      source,
      parents.map(({ specificity }) => specificity),
      true,
    )

    expect(selectors[0]).toMatchObject({
      text: '&:hover',
      specificity: [0, 2, 0],
      pseudos: [
        {
          kind: 'pseudo-class',
          name: 'hover',
        },
      ],
    })

    expect(selectors[0]).not.toHaveProperty('pattern')
  })
})
