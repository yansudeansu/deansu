import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

function analyze(decorators: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: `
import { Component, Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'

${decorators}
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

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  return {
    component,
    result: resolveComponentMetadata(component, source),
    read,
  }
}

describe('Angular component metadata resolution', () => {
  it.each(['@Component({})', '@NgComponent({})', '@ng.Component({})'])(
    'resolves an authored metadata object: %s',
    (decorator) => {
      const { result } = analyze(decorator)

      expect(result.diagnostics).toEqual([])
      expect(result.metadata).toMatchObject({
        type: 'ObjectExpression',
        properties: [],
      })
    },
  )

  it('preserves the original metadata object and its properties', () => {
    const { component, result } = analyze(
      "@Component({ template: '<div></div>', styles: ['.card {}'] })",
    )

    expect(result.diagnostics).toEqual([])
    expect(result.metadata).toBe(component.decorators[0]?.arguments[0])

    expect(result.metadata?.properties).toHaveLength(2)
  })

  it('resolves object metadata without evaluating its properties', () => {
    const { result } = analyze('@Component({ ...sharedMetadata, template: getTemplate() })')

    expect(result.diagnostics).toEqual([])
    expect(result.metadata?.properties).toMatchObject([
      { type: 'SpreadElement' },
      { type: 'ObjectProperty', value: { type: 'CallExpression' } },
    ])
  })

  it('ignores unrelated decorators when resolving metadata', () => {
    const { result } = analyze(`
@OtherDecorator()
@Component({})
@custom
`)

    expect(result.diagnostics).toEqual([])
    expect(result.metadata?.type).toBe('ObjectExpression')
  })
})

describe('Unsupported Angular component metadata', () => {
  it.each([
    'metadata',
    'createMetadata()',
    '...metadata',
    'null',
    '42',
    'true',
    "'metadata'",
    '[]',
    'condition ? first : second',
    '({} as ComponentMetadata)',
  ])('reports unsupported metadata: %s', (argument) => {
    const { component, result } = analyze('@Component(' + argument + ')')

    expect(result.metadata).toBeUndefined()
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code: 'angular-unsupported-component-metadata',
      severity: 'warning',
      source: 'angular',
    })

    expect(component.declaration.name).toBe('CardComponent')
  })

  it('locates the unsupported metadata argument', () => {
    const { result, read } = analyze('@Component(createMetadata())')

    const location = result.diagnostics[0]?.location

    if (!location) {
      throw new Error('Expected a metadata diagnostic location')
    }

    expect(read(location)).toBe('createMetadata()')
  })
})

describe('Invalid Angular component metadata arguments', () => {
  it.each(['@Component()', '@Component({}, {})', '@Component({}, metadata, {})'])(
    'reports an invalid argument count: %s',
    (decorator) => {
      const { result, read } = analyze(decorator)

      expect(result.metadata).toBeUndefined()
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'angular-invalid-component-metadata',
        severity: 'error',
        source: 'angular',
      })

      const location = result.diagnostics[0]?.location

      if (!location) {
        throw new Error('Expected a decorator diagnostic location')
      }

      expect(read(location)).toBe(decorator.slice(1))
    },
  )
})

describe('Ambiguous Angular component metadata', () => {
  it('does not select metadata from multiple Angular decorators', () => {
    const { component, result, read } = analyze(`
@Component({ template: '<div></div>' })
@Component({ template: '<span></span>' })
`)

    expect(result.metadata).toBeUndefined()
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code: 'angular-ambiguous-component-metadata',
      severity: 'warning',
      source: 'angular',
      location: component.declaration.location,
    })

    expect(result.diagnostics[0]?.relatedLocations?.map(read)).toEqual([
      "Component({ template: '<div></div>' })",
      "Component({ template: '<span></span>' })",
    ])

    expect(component.declaration.name).toBe('CardComponent')
    expect(component.decorators).toHaveLength(2)
  })

  it('reports ambiguity across different Angular import bindings', () => {
    const { result, read } = analyze(`
@NgComponent({})
@OtherDecorator()
@ng.Component({})
`)

    expect(result.metadata).toBeUndefined()
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-ambiguous-component-metadata')

    expect(result.diagnostics[0]?.relatedLocations?.map(read)).toEqual([
      'NgComponent({})',
      'ng.Component({})',
    ])
  })

  it('reports ambiguity even when one metadata object is unsupported', () => {
    const { result } = analyze(`
@Component({})
@Component(createMetadata())
`)

    expect(result.metadata).toBeUndefined()
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-ambiguous-component-metadata')
  })
})
