import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { extendRuleContext } from '../src/context.js'
import { parseCssDocument } from '../src/parser.js'
import { createRootRuleContext } from '../src/rule.js'
import { createCssSourceReader } from '../src/source.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

function getFirstAtRule(document: SourceDocument) {
  const node = parseCssDocument(document).stylesheet?.children.toArray()[0]

  if (node?.type !== 'Atrule') {
    throw new Error('Expected a CSS at-rule')
  }

  return node
}

describe('extendRuleContext', () => {
  it.each([
    { header: '@media (min-width: 600px)', kind: 'media' },
    { header: '@supports (display: grid)', kind: 'supports' },
    { header: '@container card (width > 30rem)', kind: 'container' },
    { header: '@starting-style', kind: 'other' },
    { header: '@MEDIA screen', kind: 'media', mediaType: 'screen' },
    { header: '@media print and (color)', kind: 'media', mediaType: 'print' },
    { header: '@media screen, print', kind: 'media' },
    { header: '@media not screen', kind: 'media' },
    {
      header: '@media screen, screen and (color)',
      kind: 'media',
      mediaType: 'screen',
    },
  ])('normalizes $header', ({ header, kind, mediaType }) => {
    const document = createDocument(`${header} { .button {} }`)

    const result = extendRuleContext(
      getFirstAtRule(document),
      createCssSourceReader(document),
      createRootRuleContext(),
    )

    const endOffset = header.length + 1

    expect(result?.conditions).toEqual([
      {
        kind,
        text: `${header} `,
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: endOffset, offset: endOffset },
          },
        },
        ...(mediaType !== undefined ? { mediaType } : {}),
      },
    ])
  })

  it('accumulates nested conditions without mutating the parent context', () => {
    const document = createDocument('@media screen { @supports (display: grid) { .button {} } }')

    const source = createCssSourceReader(document)
    const root = createRootRuleContext()
    const outer = getFirstAtRule(document)
    const outerContext = extendRuleContext(outer, source, root)
    const inner = outer.block?.children.toArray()[0]

    if (!outerContext || inner?.type !== 'Atrule') {
      throw new Error('Expected nested at-rule contexts')
    }

    const innerContext = extendRuleContext(inner, source, outerContext)

    expect(root.conditions).toEqual([])
    expect(outerContext.conditions.map((condition) => condition.kind)).toEqual(['media'])
    expect(innerContext?.conditions.map((condition) => condition.kind)).toEqual([
      'media',
      'supports',
    ])
    expect(innerContext?.conditions.map((condition) => condition.mediaType)).toEqual([
      'screen',
      undefined,
    ])
  })

  it('normalizes named cascade layers', () => {
    const document = createDocument('@layer theme.components { .button {} }')

    const result = extendRuleContext(
      getFirstAtRule(document),
      createCssSourceReader(document),
      createRootRuleContext(),
    )

    expect(result?.layers).toMatchObject([{ name: 'theme.components' }])
  })

  it.each(['@layer { .button {} }', '@layer /* comment */ { .button {} }'])(
    'normalizes anonymous cascade layers: %s',
    (content) => {
      const document = createDocument(content)

      const result = extendRuleContext(
        getFirstAtRule(document),
        createCssSourceReader(document),
        createRootRuleContext(),
      )

      expect(result?.layers).toMatchObject([{ name: null }])
    },
  )

  it.each(['@scope (.card) to (.boundary)', '@scope'])('normalizes CSS scopes: %s', (header) => {
    const document = createDocument(`${header} { .button {} }`)
    const context = {
      ...createRootRuleContext(),
      scopes: [{ kind: 'global' }, { kind: 'css-module', moduleUri: document.uri }] as const,
    }

    const result = extendRuleContext(
      getFirstAtRule(document),
      createCssSourceReader(document),
      context,
    )

    expect(result?.scopes).toMatchObject([
      { kind: 'css-module', moduleUri: document.uri },
      { kind: 'css-scope', text: `${header} ` },
    ])
  })

  it.each([
    '@layer reset, theme;',
    '@import "base.css";',
    '@keyframes fade { from { opacity: 0; } to { opacity: 1; } }',
    '@font-face { font-family: Example; }',
  ])('does not interpret unsupported at-rules as styling contexts: %s', (content) => {
    const document = createDocument(content)

    expect(
      extendRuleContext(
        getFirstAtRule(document),
        createCssSourceReader(document),
        createRootRuleContext(),
      ),
    ).toBeUndefined()
  })
})
