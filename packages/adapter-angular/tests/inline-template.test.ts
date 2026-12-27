import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { extractInlineTemplate } from '../src/inline-template.js'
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

    const result = extractInlineTemplate(resolution, source, component.declaration.location)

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

describe('Angular inline template extraction', () => {
  it.each([
    {
      expression: '\'<div class="card"></div>\'',
      value: '<div class="card"></div>',
    },
    {
      expression: '"<div></div>"',
      value: '<div></div>',
    },
    {
      expression: '`<div class="card"></div>`',
      value: '<div class="card"></div>',
    },
    {
      expression: '`<div>\n  <span></span>\n</div>`',
      value: '<div>\n  <span></span>\n</div>',
    },
    {
      expression: "''",
      value: '',
    },
    {
      expression: '``',
      value: '',
    },
  ])('extracts inline template content: $expression', ({ expression, value }) => {
    const { component, result, read } = analyze(`template: ${expression}`)

    expect(result.diagnostics).toEqual([])

    const template = result.template

    if (!template) {
      throw new Error('Expected an extracted inline template')
    }

    expect(template.value).toBe(value)
    expect(read(template.location)).toBe(expression)
    expect(read(template.contentLocation)).toBe(value)
    expect(template.component).toEqual(component.declaration.location)
    expect(template).not.toHaveProperty('mappedContent')
  })

  it('preserves decoded template content and authored source mapping', () => {
    const expression = String.raw`'<div>\n</div>'`
    const { result, read } = analyze(`template: ${expression}`)

    const template = result.template

    if (!template?.mappedContent) {
      throw new Error('Expected mapped inline template content')
    }

    expect(template.value).toBe('<div>\n</div>')
    expect(read(template.location)).toBe(expression)
    expect(read(template.contentLocation)).toBe(String.raw`<div>\n</div>`)

    expect(template.mappedContent.value).toBe(template.value)
    expect(template.mappedContent.ranges).toHaveLength(template.value.length)

    expect(template.mappedContent.ranges[5]).toEqual({
      startOffset: 5,
      endOffset: 7,
    })

    expect(result.diagnostics).toEqual([])
  })

  it('preserves mapped content that decodes to an empty template', () => {
    const { result, read } = analyze("template: '\\\n'")

    const template = result.template

    if (!template) {
      throw new Error('Expected an extracted inline template')
    }

    expect(template.value).toBe('')
    expect(read(template.contentLocation)).toBe('\\\n')
    expect(template.mappedContent).toEqual({
      value: '',
      ranges: [],
    })
    expect(result.diagnostics).toEqual([])
  })

  it('preserves independent ownership for multiple components', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ template: '<div class="first"></div>' })
export class FirstComponent {}

@Component({ template: '<span class="second"></span>' })
export class SecondComponent {}
`)

    expect(results).toHaveLength(2)

    expect(results.map(({ component }) => component.declaration.name)).toEqual([
      'FirstComponent',
      'SecondComponent',
    ])

    expect(results.map(({ result }) => result.template?.value)).toEqual([
      '<div class="first"></div>',
      '<span class="second"></span>',
    ])

    for (const { component, result } of results) {
      const template = result.template

      if (!template) {
        throw new Error('Expected an extracted inline template')
      }

      expect(template.component).toEqual(component.declaration.location)
      expect(read(template.component)).toContain(`class ${component.declaration.name}`)
      expect(result.diagnostics).toEqual([])
    }

    expect(results[0]?.result.template?.component).not.toEqual(
      results[1]?.result.template?.component,
    )
  })

  it('preserves ownership for an anonymous default component', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ template: '<div></div>' })
export default class {}
`)

    expect(results).toHaveLength(1)

    const entry = results[0]

    if (!entry?.result.template) {
      throw new Error('Expected an extracted inline template')
    }

    expect(entry.component.declaration.name).toBeUndefined()
    expect(entry.result.template.component).toEqual(entry.component.declaration.location)
    expect(read(entry.result.template.component)).toContain('class {}')
  })
})

describe('Unsupported Angular inline template values', () => {
  it.each([
    'templateSource',
    'createTemplate()',
    '`<div>${content}</div>`',
    "'first' + 'second'",
    "'card' as const",
    '42',
    'null',
    'undefined',
    '[]',
    '{}',
  ])('reports unsupported template content: %s', (expression) => {
    const { result, read } = analyze(`template: ${expression}`)

    expect(result).not.toHaveProperty('template')
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-inline-template',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })

  it.each([String.raw`'\1'`, String.raw`'\xZZ'`, '`\\1`', '`\\xZZ`'])(
    'rejects recoverable malformed template content: %s',
    (expression) => {
      const { result, parserDiagnostics, read } = analyze(`template: ${expression}`, true)

      expect(parserDiagnostics).toHaveLength(1)
      expect(parserDiagnostics[0]?.code).toBe('angular-parse-error')

      expect(result).not.toHaveProperty('template')
      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = result.diagnostics[0]

      expect(diagnostic?.code).toBe('angular-unsupported-inline-template')

      if (!diagnostic?.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    },
  )
})

describe('Non-inline Angular template sources', () => {
  it.each(['', "selector: 'app-card'", "templateUrl: './card.html'", 'templateUrl: templatePath'])(
    'skips absent or external template sources: %s',
    (properties) => {
      const { result, resolution } = analyze(properties)

      expect(resolution.diagnostics).toEqual([])
      expect(result).toEqual({
        diagnostics: [],
      })
    },
  )

  it.each([
    "template: 'card', templateUrl: './card.html'",
    "template: 'first', template: 'second'",
    "template: 'card', ...sharedMetadata",
    "...sharedMetadata, template: 'card'",
    "get template() { return 'card' }",
  ])('skips unresolved sources without duplicating diagnostics: %s', (properties) => {
    const { result, resolution } = analyze(properties)

    expect(resolution.status).toBe('unresolved')
    expect(resolution.diagnostics.length).toBeGreaterThan(0)

    expect(result).toEqual({
      diagnostics: [],
    })
  })
})
