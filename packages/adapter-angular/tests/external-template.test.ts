import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { extractExternalTemplate } from '../src/external-template.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { resolveTemplateSource } from '../src/template-source.js'

function analyzeDocument(content: string, allowDiagnostics = false) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content,
  }

  const parsed = parseAngularDocument(document)

  if (!allowDiagnostics) {
    expect(parsed.diagnostics).toEqual([])
  }

  if (!parsed.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  const source = createAngularSource(document)
  const components = discoverComponents(parsed.ast, source)

  const results = components.map((component) => {
    const { metadata, diagnostics } = resolveComponentMetadata(component, source)

    expect(diagnostics).toEqual([])

    if (!metadata) {
      throw new Error('Expected a resolved metadata object')
    }

    const resolution = resolveTemplateSource(metadata, source, component.declaration.location)

    const result = extractExternalTemplate(resolution, source, component.declaration.location)

    return {
      component,
      resolution,
      result,
    }
  })

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  return {
    document,
    results,
    read,
    parserDiagnostics: parsed.diagnostics,
  }
}

function analyze(properties: string, allowDiagnostics = false) {
  const analysis = analyzeDocument(
    `
import { Component } from '@angular/core'

@Component({ ${properties} })
class CardComponent {}
`,
    allowDiagnostics,
  )

  expect(analysis.results).toHaveLength(1)

  const result = analysis.results[0]

  if (!result) {
    throw new Error('Expected an Angular component')
  }

  return {
    ...analysis,
    ...result,
  }
}

describe('Angular external template extraction', () => {
  it.each([
    {
      expression: "'./card.html'",
      specifier: './card.html',
    },
    {
      expression: '"./card.html"',
      specifier: './card.html',
    },
    {
      expression: '`./card.html`',
      specifier: './card.html',
    },
    {
      expression: "'../shared/card.html'",
      specifier: '../shared/card.html',
    },
    {
      expression: "'/templates/card.html'",
      specifier: '/templates/card.html',
    },
    {
      expression: "'card.html'",
      specifier: 'card.html',
    },
    {
      expression: "'./card.template'",
      specifier: './card.template',
    },
    {
      expression: "'./card'",
      specifier: './card',
    },
    {
      expression: "'./CARD.HTML'",
      specifier: './CARD.HTML',
    },
    {
      expression: "'https://example.com/card.html'",
      specifier: 'https://example.com/card.html',
    },
    {
      expression: "'./card.html?variant=compact#content'",
      specifier: './card.html?variant=compact#content',
    },
    {
      expression: "' ./card.html '",
      specifier: ' ./card.html ',
    },
  ])('preserves authored reference: $expression', ({ expression, specifier }) => {
    const property = `templateUrl: ${expression}`
    const { component, result, read } = analyze(property)

    expect(result.diagnostics).toEqual([])
    expect(result.externalTemplateReferences).toHaveLength(1)

    const reference = result.externalTemplateReferences[0]

    if (!reference) {
      throw new Error('Expected an external template reference')
    }

    expect(reference.specifier).toBe(specifier)
    expect(reference.languageId).toBe('html')
    expect(read(reference.location)).toBe(property)
    expect(read(reference.specifierLocation)).toBe(specifier)
    expect(reference.component).toEqual(component.declaration.location)
  })

  it.each(["'templateUrl': './card.html'", '["templateUrl"]: "./card.html"'])(
    'preserves statically named metadata properties: %s',
    (property) => {
      const { result, read } = analyze(property)

      expect(result.diagnostics).toEqual([])
      expect(result.externalTemplateReferences).toHaveLength(1)

      const reference = result.externalTemplateReferences[0]

      if (!reference) {
        throw new Error('Expected an external template reference')
      }

      expect(reference.specifier).toBe('./card.html')
      expect(read(reference.location)).toBe(property)
      expect(read(reference.specifierLocation)).toBe('./card.html')
    },
  )

  it.each([
    {
      expression: String.raw`'./\u0063ard.html'`,
      authored: String.raw`./\u0063ard.html`,
      specifier: './card.html',
    },
    {
      expression: String.raw`'./card\x2ehtml'`,
      authored: String.raw`./card\x2ehtml`,
      specifier: './card.html',
    },
    {
      expression: "'./card\\\n.html'",
      authored: './card\\\n.html',
      specifier: './card.html',
    },
    {
      expression: "'./🎨.html'",
      authored: './🎨.html',
      specifier: './🎨.html',
    },
  ])(
    'preserves decoded specifiers and authored locations: $expression',
    ({ expression, authored, specifier }) => {
      const property = `templateUrl: ${expression}`
      const { result, read } = analyze(property)

      expect(result.diagnostics).toEqual([])
      expect(result.externalTemplateReferences).toHaveLength(1)

      const reference = result.externalTemplateReferences[0]

      if (!reference) {
        throw new Error('Expected an external template reference')
      }

      expect(reference.specifier).toBe(specifier)
      expect(read(reference.location)).toBe(property)
      expect(read(reference.specifierLocation)).toBe(authored)
      expect(
        reference.specifierLocation.range.end.offset -
          reference.specifierLocation.range.start.offset,
      ).toBe(authored.length)
    },
  )

  it('preserves separate references to the same external template', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ templateUrl: './shared.html' })
export class FirstComponent {}

@Component({ templateUrl: './shared.html' })
export class SecondComponent {}
`)

    expect(results).toHaveLength(2)

    for (const { component, result } of results) {
      expect(result.diagnostics).toEqual([])
      expect(result.externalTemplateReferences).toHaveLength(1)

      const reference = result.externalTemplateReferences[0]

      if (!reference) {
        throw new Error('Expected an external template reference')
      }

      expect(reference.specifier).toBe('./shared.html')
      expect(reference.component).toEqual(component.declaration.location)
      expect(read(reference.component)).toContain(`class ${component.declaration.name}`)
    }

    const first = results[0]?.result.externalTemplateReferences[0]
    const second = results[1]?.result.externalTemplateReferences[0]

    expect(first?.component).not.toEqual(second?.component)
    expect(first?.location).not.toEqual(second?.location)
    expect(first?.specifierLocation).not.toEqual(second?.specifierLocation)
  })

  it('preserves ownership for an anonymous default component', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ templateUrl: './card.html' })
export default class {}
`)

    expect(results).toHaveLength(1)

    const entry = results[0]
    const reference = entry?.result.externalTemplateReferences[0]

    if (!entry || !reference) {
      throw new Error('Expected an external template reference')
    }

    expect(entry.component.declaration.name).toBeUndefined()
    expect(reference.component).toEqual(entry.component.declaration.location)
    expect(read(reference.component)).toContain('class {}')
  })
})

describe('Empty Angular external template specifiers', () => {
  it.each(["''", '""', '``', "'   '", String.raw`'\t\n'`, "'\\\n'"])(
    'rejects empty or whitespace-only specifiers: %s',
    (expression) => {
      const { result, read } = analyze(`templateUrl: ${expression}`)

      expect(result.externalTemplateReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = result.diagnostics[0]

      expect(diagnostic).toMatchObject({
        code: 'angular-empty-external-template-specifier',
        severity: 'warning',
        source: 'angular',
      })

      if (!diagnostic?.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    },
  )
})

describe('Unsupported Angular external template values', () => {
  it.each([
    'templatePath',
    'createTemplatePath()',
    '`./${name}.html`',
    "'./' + 'card.html'",
    "'./card.html' as const",
    '42',
    'null',
    'undefined',
    '[]',
    '{}',
  ])('reports unsupported template specifiers: %s', (expression) => {
    const { result, read } = analyze(`templateUrl: ${expression}`)

    expect(result.externalTemplateReferences).toEqual([])
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-external-template',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })

  it.each([String.raw`'\1'`, String.raw`'\xZZ'`, '`\\1`', '`\\xZZ`'])(
    'rejects recoverable malformed specifiers: %s',
    (expression) => {
      const { result, parserDiagnostics, read } = analyze(`templateUrl: ${expression}`, true)

      expect(parserDiagnostics).toHaveLength(1)
      expect(parserDiagnostics[0]?.code).toBe('angular-parse-error')

      expect(result.externalTemplateReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = result.diagnostics[0]

      expect(diagnostic?.code).toBe('angular-unsupported-external-template')

      if (!diagnostic?.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    },
  )
})

describe('Non-external Angular template sources', () => {
  it.each(['', "selector: 'app-card'", "template: '<div></div>'", 'template: templateSource'])(
    'skips absent or inline template sources: %s',
    (properties) => {
      const { result, resolution } = analyze(properties)

      expect(resolution.diagnostics).toEqual([])
      expect(result).toEqual({
        externalTemplateReferences: [],
        diagnostics: [],
      })
    },
  )

  it.each([
    "template: 'card', templateUrl: './card.html'",
    "templateUrl: './first.html', templateUrl: './second.html'",
    "templateUrl: './card.html', ...sharedMetadata",
    "...sharedMetadata, templateUrl: './card.html'",
    "get templateUrl() { return './card.html' }",
  ])('skips unresolved sources without duplicating diagnostics: %s', (properties) => {
    const { result, resolution } = analyze(properties)

    expect(resolution.status).toBe('unresolved')
    expect(resolution.diagnostics.length).toBeGreaterThan(0)

    expect(result).toEqual({
      externalTemplateReferences: [],
      diagnostics: [],
    })
  })
})
