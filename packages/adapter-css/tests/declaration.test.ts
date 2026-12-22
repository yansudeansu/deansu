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
