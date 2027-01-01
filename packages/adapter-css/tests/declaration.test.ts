import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { normalizeDeclaration } from '../src/declaration.js'
import { parseCssDocument } from '../src/parser.js'
import { createCssSourceReader } from '../src/source.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

function getFirstDeclaration(document: SourceDocument) {
  const rule = parseCssDocument(document).stylesheet?.children.toArray()[0]
  const declaration = rule?.type === 'Rule' ? rule.block.children.toArray()[0] : undefined

  if (declaration?.type !== 'Declaration') {
    throw new Error('Expected a CSS declaration')
  }

  return declaration
}

describe('normalizeDeclaration', () => {
  it('normalizes a declaration with precise source locations', () => {
    const document = createDocument('.button { color: red !important; }')
    const declaration = getFirstDeclaration(document)

    expect(normalizeDeclaration(declaration, createCssSourceReader(document))).toEqual({
      property: 'color',
      normalizedProperty: 'color',
      valueEvidence: 'grammar-matched',
      value: 'red ',
      important: true,
      location: {
        uri: document.uri,
        range: {
          start: { line: 0, column: 10, offset: 10 },
          end: { line: 0, column: 31, offset: 31 },
        },
      },
      propertyLocation: {
        uri: document.uri,
        range: {
          start: { line: 0, column: 10, offset: 10 },
          end: { line: 0, column: 15, offset: 15 },
        },
      },
      valueLocation: {
        uri: document.uri,
        range: {
          start: { line: 0, column: 17, offset: 17 },
          end: { line: 0, column: 21, offset: 21 },
        },
      },
      provenance: { kind: 'authored' },
    })
  })

  it.each([
    {
      name: 'ordinary property',
      input: 'color: red',
      property: 'color',
      normalizedProperty: 'color',
      value: 'red',
      important: false,
    },
    {
      name: 'property capitalization and comments',
      input: 'COLOR /* comment */ : red !important',
      property: 'COLOR',
      normalizedProperty: 'color',
      value: 'red ',
      important: true,
    },
    {
      name: 'custom property',
      input: '--brand:  rgb(10 20 30 / 50%) ',
      property: '--brand',
      normalizedProperty: '--brand',
      value: '  rgb(10 20 30 / 50%) ',
      important: false,
    },
    {
      name: 'case-sensitive custom property',
      input: '--Brand: red',
      property: '--Brand',
      normalizedProperty: '--Brand',
      value: ' red',
      important: false,
    },
    {
      name: 'escaped custom property name',
      input: String.raw`--\42 rand: red`,
      property: String.raw`--\42 rand`,
      normalizedProperty: '--Brand',
      value: ' red',
      important: false,
    },
    {
      name: 'quoted delimiters',
      input: 'content: "a; b: c"',
      property: 'content',
      normalizedProperty: 'content',
      value: '"a; b: c"',
      important: false,
    },
    {
      name: 'functional value',
      input: 'background: linear-gradient(red, blue)',
      property: 'background',
      normalizedProperty: 'background',
      value: 'linear-gradient(red, blue)',
      important: false,
    },
    {
      name: 'empty custom property',
      input: '--empty: ',
      property: '--empty',
      normalizedProperty: '--empty',
      value: ' ',
      important: false,
    },
    {
      name: 'escaped property name',
      input: 'c\\6f lor: blue',
      property: 'c\\6f lor',
      normalizedProperty: 'color',
      value: 'blue',
      important: false,
    },
  ])('preserves $name', ({ input, property, normalizedProperty, value, important }) => {
    const document = createDocument(`.example { ${input}; }`)
    const declaration = getFirstDeclaration(document)
    const result = normalizeDeclaration(declaration, createCssSourceReader(document))

    expect(result).toMatchObject({
      property,
      normalizedProperty,
      value,
      important,
      provenance: { kind: 'authored' },
    })

    expect(
      document.content.slice(
        result.propertyLocation?.range.start.offset,
        result.propertyLocation?.range.end.offset,
      ),
    ).toBe(property)

    expect(
      document.content.slice(
        result.valueLocation?.range.start.offset,
        result.valueLocation?.range.end.offset,
      ),
    ).toBe(value)
  })

  it('omits property locations when the source spelling cannot be established', () => {
    const document = createDocument('.button { color: red; }')
    const declaration = {
      ...getFirstDeclaration(document),
      property: 'unknown',
    }

    const result = normalizeDeclaration(declaration, createCssSourceReader(document))

    expect(result.propertyLocation).toBeUndefined()
  })
})

describe('Declaration value grammar evidence', () => {
  it.each([
    ['margin: 20px', 'grammar-matched'],
    ['margin: 10px 20px 30px 40px', 'grammar-matched'],
    ['margin: auto', 'grammar-matched'],
    ['margin: invalid', 'grammar-mismatch'],
    ['margin: 1px 2px 3px 4px 5px', 'grammar-mismatch'],
    ['margin: var(--spacing)', 'unresolved'],
    ['margin: calc(10px + 2%)', 'grammar-matched'],
    ['margin: inherit', 'grammar-matched'],
    ['padding: -10px', 'grammar-mismatch'],
    ['border: 1px solid red', 'grammar-matched'],
    ['background: red', 'grammar-matched'],
    ['flex: 1', 'grammar-matched'],
    ['color: not-a-color', 'grammar-mismatch'],
    ['color: var(--theme)', 'unresolved'],
    ['color: oklch(60% 0.2 120)', 'grammar-matched'],
    ['--custom: anything', 'unresolved'],
    ['unknown-property: 10px', 'unresolved'],
  ])('preserves grammar evidence for %s', (input, evidence) => {
    const document = createDocument(`.example { ${input}; }`)
    const declaration = getFirstDeclaration(document)
    const result = normalizeDeclaration(declaration, createCssSourceReader(document))

    expect(result.valueEvidence).toBe(evidence)
  })
})

describe('CSS-wide keyword evidence', () => {
  it.each([
    ['initial', 'initial'],
    ['inherit', 'inherit'],
    ['unset', 'unset'],
    ['revert', 'revert'],
    ['revert-layer', 'revert-layer'],
    ['REVERT-LAYER', 'revert-layer'],
    [String.raw`r\65 vert`, 'revert'],
    [String.raw`r\65 vert-layer`, 'revert-layer'],
    ['/* before */ inherit /* after */', 'inherit'],
  ])('recognizes %s as %s', (value, keyword) => {
    const document = createDocument(`.example { color: ${value}; }`)
    const result = normalizeDeclaration(
      getFirstDeclaration(document),
      createCssSourceReader(document),
    )

    expect(result.cssWideKeyword).toBe(keyword)
  })

  it.each(['red', 'var(--theme)', '"inherit"', 'inherit red', 'revert-layer red'])(
    'does not interpret %s as a standalone CSS-wide keyword',
    (value) => {
      const document = createDocument(`.example { color: ${value}; }`)
      const result = normalizeDeclaration(
        getFirstDeclaration(document),
        createCssSourceReader(document),
      )

      expect(result.cssWideKeyword).toBeUndefined()
    },
  )

  it('preserves the original spelling of an escaped keyword', () => {
    const value = String.raw`r\65 vert-layer`
    const document = createDocument(`.example { color: ${value}; }`)
    const result = normalizeDeclaration(
      getFirstDeclaration(document),
      createCssSourceReader(document),
    )

    expect(result.cssWideKeyword).toBe('revert-layer')
    expect(result.value).toBe(value)
  })
})
