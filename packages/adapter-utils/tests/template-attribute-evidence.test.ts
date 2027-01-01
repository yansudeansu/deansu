import type { MarkupAttribute, MarkupDynamicAttribute, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createTemplateAttributeEvidence } from '../src/template-attribute-evidence.js'

const location: SourceLocation = {
  uri: 'file:///template.html',
  range: {
    start: { offset: 0, line: 0, column: 0 },
    end: { offset: 1, line: 0, column: 1 },
  },
}

const attributes: readonly MarkupAttribute[] = [
  { name: 'id', value: 'card' },
  { name: 'data-state', value: 'open' },
  { name: 'aria-label', value: 'Card' },
  { name: 'title', value: 'Example' },
]

function expression(name: string): MarkupDynamicAttribute {
  return {
    kind: 'expression',
    name,
    expression: 'value',
    location,
    nameLocation: location,
    expressionLocation: location,
  }
}

describe('Template attribute evidence', () => {
  it('establishes supported serialized attributes', () => {
    const evidence = createTemplateAttributeEvidence(attributes, [], true)

    expect(evidence.complete).toBe(false)
    expect(evidence.attributes.map(({ name }) => name)).toEqual(['id', 'data-state', 'aria-label'])
  })

  it('preserves established values around unrelated expressions', () => {
    const evidence = createTemplateAttributeEvidence(attributes, [expression('title')], true)

    expect(evidence.attributes).toHaveLength(3)
  })

  it.each(['id', 'ID', 'attr.id'])('does not establish an attribute affected by %s', (name) => {
    const evidence = createTemplateAttributeEvidence(attributes, [expression(name)], true)

    expect(evidence.attributes.map((attribute) => attribute.name)).toEqual([
      'data-state',
      'aria-label',
    ])
  })

  it('preserves uncertainty around spreads', () => {
    const evidence = createTemplateAttributeEvidence(
      attributes,
      [
        {
          kind: 'spread',
          expression: 'props',
          location,
          expressionLocation: location,
        },
      ],
      true,
    )

    expect(evidence).toEqual({ attributes: [], complete: false })
  })

  it('preserves uncertainty around dynamic names', () => {
    const evidence = createTemplateAttributeEvidence(
      attributes,
      [
        {
          kind: 'dynamic-name',
          nameExpression: 'name',
          expression: 'value',
          location,
          nameLocation: location,
          expressionLocation: location,
        },
      ],
      true,
    )

    expect(evidence).toEqual({ attributes: [], complete: false })
  })

  it('does not establish conflicting duplicate values', () => {
    const evidence = createTemplateAttributeEvidence(
      [...attributes, { name: 'id', value: 'other' }],
      [],
      true,
    )

    expect(evidence.attributes.some(({ name }) => name === 'id')).toBe(false)
  })

  it('preserves uncertainty for unsupported elements', () => {
    expect(createTemplateAttributeEvidence(attributes, [], false)).toEqual({
      attributes: [],
      complete: false,
    })
  })
})
