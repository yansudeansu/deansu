import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { resolveExternalStyleSource } from '../src/external-style-source.js'
import { getNodeLocation } from '../src/node-source.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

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
    throw new Error('Expected an Angular component')
  }

  const { metadata, diagnostics } = resolveComponentMetadata(component, source)

  expect(diagnostics).toEqual([])

  if (!metadata) {
    throw new Error('Expected a resolved metadata object')
  }

  const result = resolveExternalStyleSource(metadata, source, component.declaration.location)

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  function readProperty() {
    if (result.status !== 'single' && result.status !== 'multiple') {
      throw new Error('Expected a resolved stylesheet source')
    }

    const location = getNodeLocation(result.property, source)

    if (!location) {
      throw new Error('Expected a metadata property location')
    }

    return read(location)
  }

  return {
    result,
    read,
    readProperty,
  }
}

describe('Absent Angular external stylesheet sources', () => {
  it.each([
    '',
    "selector: 'app-card'",
    "template: '<div></div>'",
    "styles: '.card {}'",
    "styles: ['.card {}']",
  ])('returns an absent source for: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toEqual({
      status: 'absent',
      diagnostics: [],
    })
  })
})

describe('Singular Angular external stylesheet sources', () => {
  it.each([
    "styleUrl: './card.css'",
    'styleUrl: "./card.scss"',
    'styleUrl: `./card.css`',
    "'styleUrl': './card.css'",
    '["styleUrl"]: "./card.css"',
    'styleUrl: stylesheet',
    'styleUrl',
    "styleUrl: ''",
    "styleUrl: ['./card.css']",
  ])('resolves the authored singular property: %s', (property) => {
    const { result, readProperty } = analyze(property)

    expect(result.status).toBe('single')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe(property)
  })
})

describe('Plural Angular external stylesheet sources', () => {
  it.each([
    "styleUrls: ['./card.css']",
    "styleUrls: ['./card.css', './shared.scss']",
    'styleUrls: [`./card.css`]',
    "'styleUrls': ['./card.css']",
    '["styleUrls"]: ["./card.css"]',
    'styleUrls: stylesheets',
    'styleUrls',
    'styleUrls: []',
    "styleUrls: './card.css'",
  ])('resolves the authored plural property: %s', (property) => {
    const { result, readProperty } = analyze(property)

    expect(result.status).toBe('multiple')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe(property)
  })
})

describe('Ambiguous Angular external stylesheet sources', () => {
  it.each([
    ["styleUrl: './card.css'", "styleUrls: ['./shared.css']"],
    ["styleUrls: ['./shared.css']", "styleUrl: './card.css'"],
    ["styleUrl: './card.css'", 'styleUrls: []'],
    ["styleUrl: ''", 'styleUrls: []'],
    ['styleUrl: stylesheet', 'styleUrls: stylesheets'],
    ["styleUrl: './card.css'", 'styleUrls: stylesheets'],
  ])('reports competing properties: %s and %s', (first, second) => {
    const { result, read } = analyze(`${first}, ${second}`)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-ambiguous-external-style-source',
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

describe('Duplicate Angular external stylesheet properties', () => {
  it.each([
    "styleUrl: './first.css', styleUrl: './last.css'",
    "styleUrls: ['./first.css'], styleUrls: ['./last.css']",
  ])('reports duplicate properties: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    expect(result.diagnostics[0]).toMatchObject({
      code: 'angular-duplicate-metadata-property',
      severity: 'warning',
      source: 'angular',
    })
  })
})

describe('Unknown Angular external stylesheet assignments', () => {
  it.each([
    {
      properties: '...sharedMetadata',
      count: 2,
    },
    {
      properties: '[key]: value',
      count: 2,
    },
    {
      properties: "styleUrl: './card.css', ...sharedMetadata",
      count: 2,
    },
    {
      properties: "styleUrls: ['./card.css'], ...sharedMetadata",
      count: 2,
    },
    {
      properties: "styleUrl: './card.css', [key]: value",
      count: 2,
    },
    {
      properties: "styleUrls: ['./card.css'], [key]: value",
      count: 2,
    },
    {
      properties: "...sharedMetadata, styleUrl: './card.css'",
      count: 1,
    },
    {
      properties: "...sharedMetadata, styleUrls: ['./card.css']",
      count: 1,
    },
    {
      properties: "[key]: value, styleUrl: './card.css'",
      count: 1,
    },
    {
      properties: "[key]: value, styleUrls: ['./card.css']",
      count: 1,
    },
  ])('preserves uncertainty for: $properties', ({ properties, count }) => {
    const { result } = analyze(properties)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(count)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic).toMatchObject({
        code: 'angular-unresolved-metadata-property',
        severity: 'warning',
        source: 'angular',
      })
    }
  })
})

describe('Unsupported Angular external stylesheet properties', () => {
  it.each([
    "get styleUrl() { return './card.css' }",
    'set styleUrl(value) {}',
    "styleUrl() { return './card.css' }",
    "get styleUrls() { return ['./card.css'] }",
    'set styleUrls(value) {}',
    "styleUrls() { return ['./card.css'] }",
  ])('reports unsupported declarations: %s', (property) => {
    const { result, read } = analyze(property)

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-metadata-property',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(property)
  })

  it('preserves independent diagnostics for both properties', () => {
    const { result } = analyze(
      "styleUrl: './first.css', styleUrl: './last.css', get styleUrls() { return [] }",
    )

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'angular-duplicate-metadata-property',
      'angular-unsupported-metadata-property',
    ])
  })

  it('does not confirm a singular source when the plural source is unsupported', () => {
    const { result } = analyze("styleUrl: './card.css', get styleUrls() { return [] }")

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    expect(result.diagnostics[0]?.code).toBe('angular-unsupported-metadata-property')
  })

  it('does not confirm a plural source when the singular source is unsupported', () => {
    const { result } = analyze("styleUrls: ['./card.css'], get styleUrl() { return '' }")

    expect(result.status).toBe('unresolved')
    expect(result).not.toHaveProperty('property')
    expect(result.diagnostics).toHaveLength(1)

    expect(result.diagnostics[0]?.code).toBe('angular-unsupported-metadata-property')
  })
})

describe('Independent Angular inline and external stylesheet sources', () => {
  it('resolves a singular source alongside inline styles', () => {
    const { result, readProperty } = analyze("styles: '.card {}', styleUrl: './shared.css'")

    expect(result.status).toBe('single')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe("styleUrl: './shared.css'")
  })

  it('resolves a plural source alongside inline styles', () => {
    const { result, readProperty } = analyze("styles: ['.card {}'], styleUrls: ['./shared.css']")

    expect(result.status).toBe('multiple')
    expect(result.diagnostics).toEqual([])
    expect(readProperty()).toBe("styleUrls: ['./shared.css']")
  })
})
