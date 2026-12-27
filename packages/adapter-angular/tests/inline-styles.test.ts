import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { extractInlineStyles } from '../src/inline-styles.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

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

    return {
      component,
      result: extractInlineStyles(metadata, source, component.declaration.location),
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

describe('Angular inline stylesheet extraction', () => {
  it.each([
    {
      expression: "'.card {}'",
      value: '.card {}',
    },
    {
      expression: '".card {}"',
      value: '.card {}',
    },
    {
      expression: '`.card { color: red; }`',
      value: '.card { color: red; }',
    },
    {
      expression: '`.card {\n  color: red;\n}`',
      value: '.card {\n  color: red;\n}',
    },
    {
      expression: "''",
      value: '',
    },
    {
      expression: '``',
      value: '',
    },
  ])('extracts static stylesheet content: $expression', ({ expression, value }) => {
    const { component, result, read } = analyze(`styles: ${expression}`)

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)

    const block = result.styleBlocks[0]

    if (!block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(block.languageId).toBe('css')
    expect(read(block.location)).toBe(value)
    expect(block.component).toEqual(component.declaration.location)
    expect(block.scopes).toEqual([{ kind: 'unknown' }])
    expect(block).not.toHaveProperty('mappedContent')
  })

  it('extracts multiple stylesheets in authored order', () => {
    const { component, result, read } = analyze("styles: ['.first {}', `.second {}`, '.third {}']")

    expect(result.diagnostics).toEqual([])

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual([
      '.first {}',
      '.second {}',
      '.third {}',
    ])

    for (const block of result.styleBlocks) {
      expect(block.languageId).toBe('css')
      expect(block.component).toEqual(component.declaration.location)
      expect(block.scopes).toEqual([{ kind: 'unknown' }])
    }
  })

  it('preserves identical stylesheets at distinct authored locations', () => {
    const { result, read } = analyze("styles: ['.card {}', '.card {}']")

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(2)

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual([
      '.card {}',
      '.card {}',
    ])

    expect(result.styleBlocks[0]?.location).not.toEqual(result.styleBlocks[1]?.location)
  })

  it('preserves empty entries in stylesheet arrays', () => {
    const { result, read } = analyze("styles: ['', '.card {}', ``]")

    expect(result.diagnostics).toEqual([])

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['', '.card {}', ''])
  })

  it.each([
    '',
    "selector: 'app-card'",
    'styles: []',
    "styleUrl: './card.css'",
    "styleUrls: ['./card.css']",
  ])('returns no inline stylesheets for: %s', (properties) => {
    const { result } = analyze(properties)

    expect(result).toEqual({
      styleBlocks: [],
      diagnostics: [],
    })
  })

  it.each(["'styles': '.card {}'", '["styles"]: ".card {}"'])(
    'supports statically named metadata properties: %s',
    (properties) => {
      const { result, read } = analyze(properties)

      expect(result.diagnostics).toEqual([])
      expect(result.styleBlocks).toHaveLength(1)

      const block = result.styleBlocks[0]

      if (!block) {
        throw new Error('Expected an embedded stylesheet')
      }

      expect(read(block.location)).toBe('.card {}')
    },
  )
})

describe('Angular inline stylesheet source mapping', () => {
  it.each([
    {
      expression: String.raw`'.card {\n}'`,
      authored: String.raw`.card {\n}`,
      decoded: '.card {\n}',
    },
    {
      expression: String.raw`'.\u0063ard {}'`,
      authored: String.raw`.\u0063ard {}`,
      decoded: '.card {}',
    },
    {
      expression: "'.card\\\n {}'",
      authored: '.card\\\n {}',
      decoded: '.card {}',
    },
    {
      expression: '`.card {\r\n  color: red;\r\n}`',
      authored: '.card {\r\n  color: red;\r\n}',
      decoded: '.card {\n  color: red;\n}',
    },
    {
      expression: "'\\\n'",
      authored: '\\\n',
      decoded: '',
    },
  ])('preserves decoded stylesheet content: $expression', ({ expression, authored, decoded }) => {
    const { result, read } = analyze(`styles: ${expression}`)

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)

    const block = result.styleBlocks[0]

    if (!block?.mappedContent) {
      throw new Error('Expected mapped stylesheet content')
    }

    expect(read(block.location)).toBe(authored)
    expect(block.mappedContent.value).toBe(decoded)
    expect(block.mappedContent.ranges).toHaveLength(decoded.length)
  })

  it('preserves exact source ranges for decoded CSS characters', () => {
    const expression = String.raw`'.\u0063ard {}'`
    const { result, read } = analyze(`styles: ${expression}`)

    const block = result.styleBlocks[0]

    if (!block?.mappedContent) {
      throw new Error('Expected mapped stylesheet content')
    }

    expect(read(block.location)).toBe(String.raw`.\u0063ard {}`)

    expect(block.mappedContent.ranges[0]).toEqual({
      startOffset: 0,
      endOffset: 1,
    })

    expect(block.mappedContent.ranges[1]).toEqual({
      startOffset: 1,
      endOffset: 7,
    })

    expect(block.mappedContent.ranges[2]).toEqual({
      startOffset: 7,
      endOffset: 8,
    })
  })

  it('maps stylesheet array entries independently', () => {
    const properties = String.raw`styles: ['.first {}', '.\u0073econd {}']`
    const { result, read } = analyze(properties)

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(2)

    const [first, second] = result.styleBlocks

    if (!first || !second?.mappedContent) {
      throw new Error('Expected contiguous and mapped stylesheets')
    }

    expect(read(first.location)).toBe('.first {}')
    expect(first).not.toHaveProperty('mappedContent')

    expect(read(second.location)).toBe(String.raw`.\u0073econd {}`)
    expect(second.mappedContent.value).toBe('.second {}')
    expect(second.mappedContent.ranges[1]).toEqual({
      startOffset: 1,
      endOffset: 7,
    })
  })

  it('preserves UTF-16 offsets for astral characters', () => {
    const { result, read } = analyze("styles: '.🎨 {}'")

    const block = result.styleBlocks[0]

    if (!block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(read(block.location)).toBe('.🎨 {}')
    expect(block.location.range.end.offset - block.location.range.start.offset).toBe(
      '.🎨 {}'.length,
    )

    expect(block).not.toHaveProperty('mappedContent')
  })
})

describe('Angular inline stylesheet ownership and scope', () => {
  it('preserves independent ownership across components', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ styles: ['.first {}', '.shared {}'] })
export class FirstComponent {}

@Component({ styles: '.shared {}' })
export class SecondComponent {}
`)

    expect(results).toHaveLength(2)

    expect(results.map(({ result }) => result.styleBlocks.length)).toEqual([2, 1])

    for (const { component, result } of results) {
      expect(result.diagnostics).toEqual([])

      for (const block of result.styleBlocks) {
        expect(block.component).toEqual(component.declaration.location)
        expect(block.scopes).toEqual([{ kind: 'unknown' }])
      }

      expect(read(component.declaration.location)).toContain(`class ${component.declaration.name}`)
    }

    expect(results[0]?.result.styleBlocks[1]?.component).not.toEqual(
      results[1]?.result.styleBlocks[0]?.component,
    )
  })

  it('preserves ownership for anonymous default components', () => {
    const { results } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ styles: '.card {}' })
export default class {}
`)

    expect(results).toHaveLength(1)

    const entry = results[0]
    const block = entry?.result.styleBlocks[0]

    if (!entry || !block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(entry.component.declaration.name).toBeUndefined()
    expect(block.component).toEqual(entry.component.declaration.location)
  })

  it.each([
    'ViewEncapsulation.Emulated',
    'ViewEncapsulation.None',
    'ViewEncapsulation.ShadowDom',
    'customEncapsulation',
  ])('does not infer encapsulation from: %s', (encapsulation) => {
    const { result } = analyze(`styles: '.card {}', encapsulation: ${encapsulation}`)

    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.styleBlocks[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })
})

describe('Unsupported Angular inline stylesheet values', () => {
  it.each([
    'stylesheet',
    'createStyles()',
    '`.card { color: ${color}; }`',
    "'.card' + ' {}'",
    "'.card {}' as const",
    "['.card {}'] as const",
    '42',
    'null',
    'undefined',
    '{}',
  ])('reports unsupported stylesheet content: %s', (expression) => {
    const { result, read } = analyze(`styles: ${expression}`)

    expect(result.styleBlocks).toEqual([])
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-inline-style',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })

  it.each([
    'dynamicStyles',
    '...sharedStyles',
    "['.nested {}']",
    'null',
    '42',
    'createStyles()',
    '`.card { color: ${color}; }`',
  ])('preserves static neighbors of unsupported entries: %s', (entry) => {
    const { result, read } = analyze(`styles: ['.first {}', ${entry}, '.last {}']`)

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual([
      '.first {}',
      '.last {}',
    ])

    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic?.code).toBe('angular-unsupported-inline-style')

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(entry)
  })

  it('reports each unsupported array entry independently', () => {
    const { result, read } = analyze("styles: [first, '.card {}', ...sharedStyles, last]")

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['.card {}'])

    expect(result.diagnostics).toHaveLength(3)

    expect(
      result.diagnostics.map((diagnostic) => {
        expect(diagnostic.code).toBe('angular-unsupported-inline-style')

        if (!diagnostic.location) {
          throw new Error('Expected a diagnostic location')
        }

        return read(diagnostic.location)
      }),
    ).toEqual(['first', '...sharedStyles', 'last'])
  })

  it.each([
    {
      expression: "['.first {}', , '.last {}']",
      expected: ['.first {}', '.last {}'],
      missing: 1,
    },
    {
      expression: "[, '.card {}', ,]",
      expected: ['.card {}'],
      missing: 2,
    },
    {
      expression: '[,,]',
      expected: [],
      missing: 2,
    },
  ])('reports sparse array entries: $expression', ({ expression, expected, missing }) => {
    const { result, read } = analyze(`styles: ${expression}`)

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(expected)

    expect(result.diagnostics).toHaveLength(missing)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic).toMatchObject({
        code: 'angular-missing-inline-style-entry',
        severity: 'warning',
        source: 'angular',
      })

      if (!diagnostic.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    }
  })

  it('does not treat a trailing comma as a missing entry', () => {
    const { result } = analyze("styles: ['.card {}',]")

    expect(result.styleBlocks).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([String.raw`'\1'`, String.raw`'\xZZ'`, '`\\1`', '`\\xZZ`'])(
    'rejects recoverable malformed stylesheet strings: %s',
    (expression) => {
      const { result, parserDiagnostics, read } = analyze(
        `styles: ['.first {}', ${expression}, '.last {}']`,
        true,
      )

      expect(parserDiagnostics).toHaveLength(1)
      expect(parserDiagnostics[0]?.code).toBe('angular-parse-error')

      expect(result.styleBlocks.map((block) => read(block.location))).toEqual([
        '.first {}',
        '.last {}',
      ])

      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = result.diagnostics[0]

      expect(diagnostic?.code).toBe('angular-unsupported-inline-style')

      if (!diagnostic?.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    },
  )
})

describe('Angular inline stylesheet metadata resolution', () => {
  it.each([
    {
      properties: "styles: '.first {}', styles: '.last {}'",
      code: 'angular-duplicate-metadata-property',
    },
    {
      properties: "styles: '.card {}', ...sharedMetadata",
      code: 'angular-unresolved-metadata-property',
    },
    {
      properties: '...sharedMetadata',
      code: 'angular-unresolved-metadata-property',
    },
    {
      properties: "styles: '.card {}', [key]: value",
      code: 'angular-unresolved-metadata-property',
    },
    {
      properties: "get styles() { return '.card {}' }",
      code: 'angular-unsupported-metadata-property',
    },
    {
      properties: "styles() { return '.card {}' }",
      code: 'angular-unsupported-metadata-property',
    },
  ])('reports unresolved stylesheet metadata: $properties', ({ properties, code }) => {
    const { result } = analyze(properties)

    expect(result.styleBlocks).toEqual([])
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code,
      severity: 'warning',
      source: 'angular',
    })
  })

  it.each(["...sharedMetadata, styles: '.card {}'", "[key]: value, styles: '.card {}'"])(
    'accepts explicit styles after unknown assignments: %s',
    (properties) => {
      const { result, read } = analyze(properties)

      expect(result.diagnostics).toEqual([])

      expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['.card {}'])
    },
  )

  it('extracts inline styles independently of external styles', () => {
    const { result, read } = analyze("styles: '.card {}', styleUrls: ['./shared.css']")

    expect(result.diagnostics).toEqual([])

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['.card {}'])
  })
})
