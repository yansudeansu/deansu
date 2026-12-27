import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { resolveMetadataProperty } from '../src/metadata-property.js'
import { getNodeText } from '../src/node-source.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

function analyze(properties: string, name = 'template') {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: `
import { Component } from '@angular/core'

@Component({ ${properties} })
class CardComponent {}
`,
  }

  const parsed = parseAngularDocument(document)

  expect(parsed.diagnostics).toEqual([])

  if (!parsed.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  const source = createAngularSource(document)
  const components = discoverComponents(parsed.ast, source)

  expect(components).toHaveLength(1)

  const component = components[0]

  if (!component) {
    throw new Error('Expected an Angular component declaration')
  }

  const { metadata, diagnostics } = resolveComponentMetadata(component, source)

  expect(diagnostics).toEqual([])

  if (!metadata) {
    throw new Error('Expected a resolved metadata object')
  }

  return {
    metadata,
    source,
    result: resolveMetadataProperty(metadata, name),
  }
}

describe('Angular metadata property names', () => {
  it.each([
    "template: 'card'",
    "'template': 'card'",
    '"template": "card"',
    "['template']: 'card'",
    '["template"]: "card"',
    String.raw`'tem\u0070late': 'card'`,
  ])('recognizes a static property name: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toMatchObject({
      status: 'resolved',
      property: {
        type: 'ObjectProperty',
        value: {
          type: 'StringLiteral',
          value: 'card',
        },
      },
    })
  })

  it.each(['42: true', '[42]: true', '42n: true', '[42n]: true'])(
    'recognizes numeric property names: %s',
    (properties) => {
      const { result } = analyze(properties, '42')

      expect(result).toMatchObject({
        status: 'resolved',
        property: {
          type: 'ObjectProperty',
          value: {
            type: 'BooleanLiteral',
            value: true,
          },
        },
      })
    },
  )

  it.each([
    '',
    "selector: 'app-card'",
    "templateUrl: './card.html'",
    "Template: 'card'",
    "42: 'card'",
    "42n: 'card'",
    "['styles']: []",
  ])('reports an absent property: %s', (properties) => {
    expect(analyze(properties).result).toEqual({
      status: 'absent',
    })
  })

  it('preserves shorthand properties for subsequent value analysis', () => {
    const { result } = analyze('template')

    expect(result).toMatchObject({
      status: 'resolved',
      property: {
        shorthand: true,
        value: {
          type: 'Identifier',
          name: 'template',
        },
      },
    })
  })

  it('preserves dynamic values for subsequent value analysis', () => {
    const { result } = analyze('template: createTemplate()')

    expect(result).toMatchObject({
      status: 'resolved',
      property: {
        value: {
          type: 'CallExpression',
        },
      },
    })
  })

  it('preserves the original authored property node', () => {
    const { metadata, result, source } = analyze("selector: 'app-card', template: 'card'")

    if (result.status !== 'resolved') {
      throw new Error('Expected a resolved metadata property')
    }

    expect(result.property).toBe(metadata.properties[1])
    expect(getNodeText(result.property, source)).toBe("template: 'card'")
  })
})

describe('Duplicate Angular metadata properties', () => {
  it.each([
    "template: 'first', template: 'second'",
    "template: 'first', 'template': 'second'",
    "template: 'first', ['template']: 'second'",
    "template: 'first', ...shared, template: 'second'",
    "template: 'first', template: 'second', ...shared",
    "template: 'first', get template() { return 'second' }",
  ])('reports duplicate explicit properties: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'duplicate',
    })

    if (result.status !== 'unresolved') {
      throw new Error('Expected an unresolved metadata property')
    }

    expect(result.entries).toHaveLength(2)
  })

  it('preserves duplicate property evidence in authored order', () => {
    const { result, source } = analyze(
      "template: 'first', selector: 'app-card', ['template']: 'second'",
    )

    if (result.status !== 'unresolved') {
      throw new Error('Expected an unresolved metadata property')
    }

    expect(result.entries.map((entry) => getNodeText(entry, source))).toEqual([
      "template: 'first'",
      "['template']: 'second'",
    ])
  })
})

describe('Unknown Angular metadata assignments', () => {
  it.each([
    '...shared',
    '...{ template: "card" }',
    '[key]: value',
    '[getKey()]: value',
    '[true]: value',
    "template: 'card', ...shared",
    "template: 'card', [key]: value",
    "...first, template: 'card', ...second",
  ])('reports a potentially unknown assignment: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'unknown-assignment',
    })
  })

  it.each([
    "...shared, template: 'card'",
    "[key]: value, template: 'card'",
    "...first, [key]: value, ...second, template: 'card'",
    "...shared, template: 'card', selector: 'app-card'",
    "template: 'card', ['selector']: 'app-card'",
  ])('preserves an unambiguous later assignment: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toMatchObject({
      status: 'resolved',
      property: {
        value: {
          type: 'StringLiteral',
          value: 'card',
        },
      },
    })
  })

  it('preserves unknown assignment evidence without an explicit property', () => {
    const { result, source } = analyze("...first, selector: 'app-card', [key]: value, ...second")

    if (result.status !== 'unresolved') {
      throw new Error('Expected an unresolved metadata property')
    }

    expect(result.entries.map((entry) => getNodeText(entry, source))).toEqual([
      '...first',
      '[key]: value',
      '...second',
    ])
  })

  it('preserves only relevant overriding assignment evidence', () => {
    const { result, source } = analyze(
      "...before, template: 'card', selector: 'app-card', ...after, [key]: value",
    )

    if (result.status !== 'unresolved') {
      throw new Error('Expected an unresolved metadata property')
    }

    expect(result.entries.map((entry) => getNodeText(entry, source))).toEqual([
      "template: 'card'",
      '...after',
      '[key]: value',
    ])
  })

  it('resolves uncertainty independently for each property', () => {
    const properties = "template: 'card', ...shared, styles: ['.card {}']"

    expect(analyze(properties, 'template').result).toMatchObject({
      status: 'unresolved',
      reason: 'unknown-assignment',
    })

    expect(analyze(properties, 'styles').result).toMatchObject({
      status: 'resolved',
    })

    expect(analyze(properties, 'templateUrl').result).toMatchObject({
      status: 'unresolved',
      reason: 'unknown-assignment',
    })
  })
})

describe('Unsupported Angular metadata property forms', () => {
  it.each([
    "template() { return 'card' }",
    "get template() { return 'card' }",
    'set template(value) {}',
    "['template']() { return 'card' }",
  ])('reports unsupported property forms: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'unsupported-property',
      entries: [{ type: 'ObjectMethod' }],
    })
  })

  it('ignores unrelated statically named methods', () => {
    const { result } = analyze("selector() { return 'app-card' }, template: 'card'")

    expect(result).toMatchObject({
      status: 'resolved',
    })
  })

  it('treats a dynamically named method as an unknown assignment', () => {
    const { result } = analyze("template: 'card', [key]() {}")

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'unknown-assignment',
    })
  })
})
