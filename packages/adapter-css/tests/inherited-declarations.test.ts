import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { collectBlockItems } from '../src/block.js'
import { extendRuleContext } from '../src/context.js'
import { parseCssDocument } from '../src/parser.js'
import {
  createRootRuleContext,
  normalizeInheritedDeclarations,
  normalizeStyleRule,
} from '../src/rule.js'
import { createCssSourceReader } from '../src/source.js'

function createFixture() {
  const document: SourceDocument = {
    uri: 'file:///styles.css',
    languageId: 'css',
    content: '.button { @media screen { padding: 1rem; margin: 0; } }',
  }

  const source = createCssSourceReader(document)
  const root = createRootRuleContext()
  const rule = parseCssDocument(document).stylesheet?.children.toArray()[0]

  if (rule?.type !== 'Rule') {
    throw new Error('Expected a CSS rule')
  }

  const owner = normalizeStyleRule(rule, source, root)
  const atRule = rule.block.children.toArray()[0]

  if (!owner || atRule?.type !== 'Atrule' || !atRule.block) {
    throw new Error('Expected an enclosing rule and nested at-rule')
  }

  const context = extendRuleContext(atRule, source, {
    ...root,
    nesting: [
      {
        selectors: owner.selectors,
        location: owner.location,
      },
    ],
  })

  const group = collectBlockItems(atRule.block)[0]

  if (!context || group?.kind !== 'declarations') {
    throw new Error('Expected an inherited declaration group')
  }

  return {
    document,
    source,
    root,
    owner,
    context,
    declarations: group.declarations,
  }
}

describe('normalizeInheritedDeclarations', () => {
  it('inherits authored selectors and preserves the declaration context', () => {
    const { source, owner, context, declarations } = createFixture()

    const result = normalizeInheritedDeclarations(declarations, source, context)

    expect(result).toMatchObject({
      selectors: owner.selectors,
      selectorOrigin: 'inherited',
      declarations: [
        { property: 'padding', value: '1rem' },
        { property: 'margin', value: '0' },
      ],
      conditions: context.conditions,
      scopes: context.scopes,
      layers: context.layers,
      nesting: context.nesting,
      provenance: { kind: 'authored' },
    })
  })

  it('preserves the source range of the declaration group', () => {
    const { document, source, context, declarations } = createFixture()

    const result = normalizeInheritedDeclarations(declarations, source, context)
    const startOffset = document.content.indexOf('padding')
    const endOffset = startOffset + 'padding: 1rem; margin: 0'.length

    expect(result?.location).toEqual({
      uri: document.uri,
      range: {
        start: { line: 0, column: startOffset, offset: startOffset },
        end: { line: 0, column: endOffset, offset: endOffset },
      },
    })
  })

  it('does not create inherited rules without an enclosing style rule', () => {
    const { source, root, declarations } = createFixture()

    expect(normalizeInheritedDeclarations(declarations, source, root)).toBeUndefined()
  })

  it('does not create empty inherited declaration groups', () => {
    const { source, context } = createFixture()

    expect(normalizeInheritedDeclarations([], source, context)).toBeUndefined()
  })
})
