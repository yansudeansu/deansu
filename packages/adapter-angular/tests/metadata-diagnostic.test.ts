import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { createMetadataPropertyDiagnostic } from '../src/metadata-diagnostic.js'
import { resolveMetadataProperty } from '../src/metadata-property.js'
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

  const resolution = resolveMetadataProperty(metadata, name)

  if (resolution.status !== 'unresolved') {
    throw new Error('Expected an unresolved metadata property')
  }

  const diagnostic = createMetadataPropertyDiagnostic(
    name,
    resolution,
    source,
    component.declaration.location,
  )

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  function readPrimaryLocation() {
    if (!diagnostic.location) {
      throw new Error('Expected a diagnostic location')
    }

    return read(diagnostic.location)
  }

  return {
    diagnostic,
    read,
    readPrimaryLocation,
  }
}

describe('Angular metadata property diagnostics', () => {
  it('reports duplicate metadata properties with authored evidence', () => {
    const { diagnostic, read, readPrimaryLocation } = analyze(
      "template: 'first', template: 'second'",
    )

    expect(diagnostic).toMatchObject({
      code: 'angular-duplicate-metadata-property',
      severity: 'warning',
      source: 'angular',
      message: 'Angular component metadata property "template" has multiple authored declarations.',
    })

    expect(readPrimaryLocation()).toBe("template: 'first'")
    expect(diagnostic.relatedLocations?.map(read)).toEqual(["template: 'second'"])
  })

  it('reports a spread that may override an authored property', () => {
    const { diagnostic, read, readPrimaryLocation } = analyze("template: 'card', ...sharedMetadata")

    expect(diagnostic).toMatchObject({
      code: 'angular-unresolved-metadata-property',
      severity: 'warning',
      source: 'angular',
      message:
        'Angular component metadata property "template" cannot be resolved because a spread or computed property may provide or override it.',
    })

    expect(readPrimaryLocation()).toBe("template: 'card'")
    expect(diagnostic.relatedLocations?.map(read)).toEqual(['...sharedMetadata'])
  })

  it('reports a spread that may provide an otherwise absent property', () => {
    const { diagnostic, readPrimaryLocation } = analyze('...sharedMetadata')

    expect(diagnostic.code).toBe('angular-unresolved-metadata-property')

    expect(readPrimaryLocation()).toBe('...sharedMetadata')
    expect(diagnostic).not.toHaveProperty('relatedLocations')
  })

  it('preserves multiple unknown assignments in authored order', () => {
    const { diagnostic, read, readPrimaryLocation } = analyze('...first, [key]: value, ...second')

    expect(diagnostic.code).toBe('angular-unresolved-metadata-property')

    expect(readPrimaryLocation()).toBe('...first')
    expect(diagnostic.relatedLocations?.map(read)).toEqual(['[key]: value', '...second'])
  })

  it('preserves only relevant overriding assignments', () => {
    const { diagnostic, read, readPrimaryLocation } = analyze(
      "...before, template: 'card', ...after, [key]: value",
    )

    expect(readPrimaryLocation()).toBe("template: 'card'")
    expect(diagnostic.relatedLocations?.map(read)).toEqual(['...after', '[key]: value'])
  })

  it.each([
    "template() { return 'card' }",
    "get template() { return 'card' }",
    'set template(value) {}',
  ])('reports unsupported property declarations: %s', (property) => {
    const { diagnostic, readPrimaryLocation } = analyze(property)

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-metadata-property',
      severity: 'warning',
      source: 'angular',
      message:
        'Angular component metadata property "template" uses an unsupported property declaration.',
    })

    expect(readPrimaryLocation()).toBe(property)
    expect(diagnostic).not.toHaveProperty('relatedLocations')
  })

  it.each(['templateUrl', 'styles', 'styleUrl', 'styleUrls', 'encapsulation'])(
    'identifies the requested metadata property: %s',
    (name) => {
      const { diagnostic, readPrimaryLocation } = analyze('...sharedMetadata', name)

      expect(diagnostic.code).toBe('angular-unresolved-metadata-property')

      expect(diagnostic.message).toContain(`metadata property "${name}"`)

      expect(readPrimaryLocation()).toBe('...sharedMetadata')
    },
  )
})
