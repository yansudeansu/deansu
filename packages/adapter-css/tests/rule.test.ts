import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { parseCssDocument } from '../src/parser.js'
import { createRootRuleContext, normalizeStyleRule } from '../src/rule.js'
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

describe('normalizeStyleRule', () => {
  it('normalizes a complete style rule', () => {
    const document = createDocument('.button { color: red; }')
    const rule = getFirstRule(document)
    const result = normalizeStyleRule(
      rule,
      createCssSourceReader(document),
      createRootRuleContext(),
    )

    expect(result).toMatchObject({
      selectors: [
        {
          text: '.button',
          provenance: { kind: 'authored' },
        },
      ],
      selectorOrigin: 'authored',
      declarations: [
        {
          property: 'color',
          value: 'red',
          important: false,
          provenance: { kind: 'authored' },
        },
      ],
      conditions: [],
      scopes: [{ kind: 'global' }],
      layers: [],
      nesting: [],
      location: {
        uri: document.uri,
        range: {
          start: { line: 0, column: 0, offset: 0 },
          end: { line: 0, column: 23, offset: 23 },
        },
      },
      provenance: { kind: 'authored' },
    })
  })

  it('preserves direct declarations in source order without including nested declarations', () => {
    const document = createDocument(
      '.button { color: red; &:hover { color: blue; } color: green; }',
    )

    const result = normalizeStyleRule(
      getFirstRule(document),
      createCssSourceReader(document),
      createRootRuleContext(),
    )

    expect(result?.declarations.map((declaration) => declaration.value)).toEqual(['red', 'green'])
  })

  it('preserves rules without declarations', () => {
    const document = createDocument('.button {}')

    const result = normalizeStyleRule(
      getFirstRule(document),
      createCssSourceReader(document),
      createRootRuleContext(),
    )

    expect(result?.selectors.map((selector) => selector.text)).toEqual(['.button'])
    expect(result?.declarations).toEqual([])
  })

  it('preserves the provided styling context', () => {
    const document = createDocument('.button { color: red; }')
    const context = {
      ...createRootRuleContext(),
      scopes: [{ kind: 'css-module', moduleUri: document.uri }] as const,
    }

    const result = normalizeStyleRule(
      getFirstRule(document),
      createCssSourceReader(document),
      context,
    )

    expect(result?.scopes).toEqual(context.scopes)
  })

  it('does not normalize rules without valid selectors', () => {
    const document = createDocument('.button { color: red; }')
    const rule = {
      ...getFirstRule(document),
      prelude: { type: 'Raw', value: '???' } as const,
    }

    expect(
      normalizeStyleRule(rule, createCssSourceReader(document), createRootRuleContext()),
    ).toBeUndefined()
  })
})
