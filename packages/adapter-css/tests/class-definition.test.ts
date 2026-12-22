import type { SourceDocument, StyleScope } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { extractClassDefinitions } from '../src/class-definition.js'
import { parseCssDocument } from '../src/parser.js'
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

function analyzeDefinitions(content: string, scopes: readonly StyleScope[] = [{ kind: 'global' }]) {
  const document = createDocument(`${content} { color: red; }`)
  const rule = getFirstRule(document)

  return extractClassDefinitions(rule.prelude, createCssSourceReader(document), scopes)
}

describe('extractClassDefinitions', () => {
  it('extracts class definitions with accurate source locations', () => {
    const document = createDocument('/* 🎨 */\r\n.button, .Card { color: red; }')
    const rule = getFirstRule(document)
    const scopes: readonly StyleScope[] = [{ kind: 'global' }]

    const definitions = extractClassDefinitions(
      rule.prelude,
      createCssSourceReader(document),
      scopes,
    )

    expect(definitions).toEqual([
      {
        name: 'button',
        location: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 0, offset: 10 },
            end: { line: 1, column: 7, offset: 17 },
          },
        },
        selectorLocation: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 0, offset: 10 },
            end: { line: 1, column: 7, offset: 17 },
          },
        },
        scopes,
        provenance: { kind: 'authored' },
      },
      {
        name: 'Card',
        location: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 9, offset: 19 },
            end: { line: 1, column: 14, offset: 24 },
          },
        },
        selectorLocation: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 9, offset: 19 },
            end: { line: 1, column: 14, offset: 24 },
          },
        },
        scopes,
        provenance: { kind: 'authored' },
      },
    ])
  })

  it('preserves repeated class occurrences', () => {
    const definitions = analyzeDefinitions('.button.button')

    expect(
      definitions.map(({ name, location }) => ({
        name,
        start: location.range.start.offset,
        end: location.range.end.offset,
      })),
    ).toEqual([
      { name: 'button', start: 0, end: 7 },
      { name: 'button', start: 7, end: 14 },
    ])
  })

  it('decodes escaped class names while preserving original source ranges', () => {
    const content = String.raw`.foo\:bar, .\31 23, .caf\e9, .\1f3a8`
    const definitions = analyzeDefinitions(content)

    expect(
      definitions.map(({ name, location }) => ({
        name,
        text: content.slice(location.range.start.offset, location.range.end.offset),
      })),
    ).toEqual([
      { name: 'foo:bar', text: String.raw`.foo\:bar` },
      { name: '123', text: String.raw`.\31 23` },
      { name: 'café', text: String.raw`.caf\e9` },
      { name: '🎨', text: String.raw`.\1f3a8` },
    ])
  })

  it.each([
    [':is(.card, .link):not(.disabled)', ['card', 'link', 'disabled']],
    ['.parent:has(> .child)', ['parent', 'child']],
    [':nth-child(2n of .item)', ['item']],
    [':where(.card, .link)', ['card', 'link']],
    ['& .icon', ['icon']],
  ])('extracts class definitions from %s', (content, expected) => {
    const definitions = analyzeDefinitions(content)

    expect(definitions.map(({ name }) => name)).toEqual(expected)

    expect(
      definitions.map(({ selectorLocation }) =>
        content.slice(selectorLocation.range.start.offset, selectorLocation.range.end.offset),
      ),
    ).toEqual(expected.map(() => content))
  })

  it.each([
    '*',
    '#app',
    'button',
    '[class~="button"]',
    '[data-value=".card"]',
    ':custom(.unknown)',
  ])('does not invent class definitions for %s', (content) => {
    expect(analyzeDefinitions(content)).toEqual([])
  })

  it('preserves styling scopes', () => {
    const document = createDocument('.card { color: red; }')
    const source = createCssSourceReader(document)
    const rule = getFirstRule(document)

    const scopes: readonly StyleScope[] = [
      {
        kind: 'css-scope',
        text: '@scope (.container)',
        location: {
          uri: 'file:///component.css',
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 19, offset: 19 },
          },
        },
      },
    ]

    const definitions = extractClassDefinitions(rule.prelude, source, scopes)

    expect(definitions.map((definition) => definition.scopes)).toEqual([scopes])
  })

  it('does not extract definitions from raw selector preludes', () => {
    const document = createDocument('.unknown')

    expect(
      extractClassDefinitions(
        { type: 'Raw', value: document.content },
        createCssSourceReader(document),
        [{ kind: 'global' }],
      ),
    ).toEqual([])
  })

  it('preserves known definitions when a selector list contains an unexpected node', () => {
    const document = createDocument('.card { color: red; }')
    const rule = getFirstRule(document)

    if (rule.prelude.type !== 'SelectorList') {
      throw new Error('Expected a selector list')
    }

    rule.prelude.children.appendData({
      type: 'Raw',
      value: '.unknown',
    })

    const definitions = extractClassDefinitions(rule.prelude, createCssSourceReader(document), [
      { kind: 'global' },
    ])

    expect(definitions.map((definition) => definition.name)).toEqual(['card'])

    expect(
      definitions.map(({ location }) =>
        document.content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['.card'])
  })
})
