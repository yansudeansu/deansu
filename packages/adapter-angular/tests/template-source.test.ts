import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { getNodeLocation } from '../src/node-source.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { resolveTemplateSource } from '../src/template-source.js'

function analyze(properties: string) {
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

  const result = resolveTemplateSource(metadata, source, component.declaration.location)

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  function readProperty() {
    if (result.status !== 'inline' && result.status !== 'external') {
      throw new Error('Expected a resolved template property')
    }

    const location = getNodeLocation(result.property, source)

    if (!location) {
      throw new Error('Expected a template property location')
    }

    return read(location)
  }

  return {
    result,
    read,
    readProperty,
  }
}

describe('Angular template source resolution', () => {
  it.each([
    '',
    "selector: 'app-card'",
    "styles: ['.card {}']",
    "styleUrl: './card.css'",
    "styleUrls: ['./card.css']",
  ])('reports absent template metadata: %s', (properties) => {
    expect(analyze(properties).result).toEqual({
      status: 'absent',
      diagnostics: [],
    })
  })

  it.each([
    "template: '<div></div>'",
    "template: ''",
    'template: `<div></div>`',
    "'template': '<div></div>'",
    "['template']: '<div></div>'",
    'template: templateSource',
    'template: createTemplate()',
    'template',
  ])('resolves an inline template property: %s', (property) => {
    const { result, readProperty } = analyze(property)

    expect(result.status).toBe('inline')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe(property)
  })

  it.each([
    "templateUrl: './card.html'",
    "templateUrl: ''",
    'templateUrl: `./card.html`',
    "'templateUrl': './card.html'",
    "['templateUrl']: './card.html'",
    'templateUrl: templatePath',
    'templateUrl: createTemplatePath()',
    'templateUrl',
  ])('resolves an external template property: %s', (property) => {
    const { result, readProperty } = analyze(property)

    expect(result.status).toBe('external')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe(property)
  })
})

describe('Conflicting Angular template sources', () => {
  it.each([
    ["template: 'card'", "templateUrl: './card.html'"],
    ["templateUrl: './card.html'", "template: 'card'"],
    ["template: ''", "templateUrl: './card.html'"],
    ["template: 'card'", "templateUrl: ''"],
    ['template: templateSource', "templateUrl: './card.html'"],
    ["template: 'card'", 'templateUrl: templatePath'],
    ['template: templateSource', 'templateUrl: templatePath'],
  ])('reports conflicting properties: %s, %s', (first, second) => {
    const { result, read } = analyze(`${first}, ${second}`)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-ambiguous-template-source',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(first)
    expect(diagnostic.relatedLocations?.map(read)).toEqual([second])
  })
})

describe('Uncertain Angular template sources', () => {
  it.each([
    {
      properties: "template: 'first', template: 'second'",
      name: 'template',
    },
    {
      properties: "templateUrl: './first.html', templateUrl: './second.html'",
      name: 'templateUrl',
    },
  ])('reports duplicate $name properties', ({ properties, name }) => {
    const { result } = analyze(properties)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-duplicate-metadata-property')
    expect(result.diagnostics[0]?.message).toContain(`"${name}"`)
  })

  it.each([
    '...sharedMetadata',
    '[key]: value',
    "template: 'card', ...sharedMetadata",
    "templateUrl: './card.html', ...sharedMetadata",
    "template: 'card', [key]: value",
    "templateUrl: './card.html', [key]: value",
  ])('reports uncertainty in both template properties: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(2)

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'angular-unresolved-metadata-property',
      'angular-unresolved-metadata-property',
    ])

    expect(result.diagnostics[0]?.message).toContain('"template"')
    expect(result.diagnostics[1]?.message).toContain('"templateUrl"')
  })

  it.each([
    {
      properties: "...sharedMetadata, template: 'card'",
      unresolvedName: 'templateUrl',
    },
    {
      properties: "...sharedMetadata, templateUrl: './card.html'",
      unresolvedName: 'template',
    },
    {
      properties: "[key]: value, template: 'card'",
      unresolvedName: 'templateUrl',
    },
    {
      properties: "[key]: value, templateUrl: './card.html'",
      unresolvedName: 'template',
    },
  ])(
    'does not select a template when $unresolvedName remains uncertain',
    ({ properties, unresolvedName }) => {
      const { result } = analyze(properties)

      expect(result.status).toBe('unresolved')
      expect(result).not.toHaveProperty('property')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]?.code).toBe('angular-unresolved-metadata-property')
      expect(result.diagnostics[0]?.message).toContain(`"${unresolvedName}"`)
    },
  )

  it.each([
    "get template() { return 'card' }",
    "template() { return 'card' }",
    "get templateUrl() { return './card.html' }",
    "templateUrl() { return './card.html' }",
  ])('rejects unsupported template properties: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-unsupported-metadata-property')
  })

  it('preserves independent diagnostics for both properties', () => {
    const { result } = analyze(
      "template: 'first', template: 'second', get templateUrl() { return './card.html' }",
    )

    expect(result.status).toBe('unresolved')
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'angular-duplicate-metadata-property',
      'angular-unsupported-metadata-property',
    ])
  })

  it('does not select a resolved competing template property', () => {
    const { result } = analyze("template: 'card', get templateUrl() { return './card.html' }")

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-unsupported-metadata-property')
  })
})
