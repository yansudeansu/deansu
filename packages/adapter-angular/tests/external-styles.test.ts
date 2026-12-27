import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { resolveExternalStyleSource } from '../src/external-style-source.js'
import { extractExternalStyles } from '../src/external-styles.js'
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

    const resolution = resolveExternalStyleSource(metadata, source, component.declaration.location)

    const result = extractExternalStyles(resolution, source, component.declaration.location)

    return { component, resolution, result }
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

  const entry = analysis.results[0]

  if (!entry) {
    throw new Error('Expected an Angular component')
  }

  return { ...analysis, ...entry }
}

describe('Singular Angular external stylesheets', () => {
  it.each([
    ["'./card.css'", './card.css', 'css'],
    ['"./card.scss"', './card.scss', 'scss'],
    ['`./card.sass`', './card.sass', 'sass'],
    ["'./card.less'", './card.less', 'less'],
    ["'./card.styl'", './card.styl', 'stylus'],
    ["'./card.stylus'", './card.stylus', 'stylus'],
    ["'./card.CSS'", './card.CSS', 'css'],
    ["'./card.module.css'", './card.module.css', 'css'],
    ["'../shared/card.css'", '../shared/card.css', 'css'],
    ["'./card.css?raw#theme'", './card.css?raw#theme', 'css'],
    ["'https://example.com/card.css'", 'https://example.com/card.css', 'css'],
  ])('extracts %s', (expression, specifier, languageId) => {
    const property = `styleUrl: ${expression}`
    const { result, component, read } = analyze(property)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences[0]

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(reference).toMatchObject({
      specifier,
      languageId,
      component: component.declaration.location,
      scopes: [{ kind: 'unknown' }],
    })

    expect(read(reference.location)).toBe(property)
    expect(read(reference.specifierLocation)).toBe(specifier)
  })

  it.each(["'styleUrl': './card.css'", '["styleUrl"]: "./card.css"'])(
    'supports static property names: %s',
    (property) => {
      const { result, read } = analyze(property)

      expect(result.diagnostics).toEqual([])
      expect(result.externalStyleReferences).toHaveLength(1)

      const reference = result.externalStyleReferences[0]

      if (!reference) {
        throw new Error('Expected an external stylesheet reference')
      }

      expect(reference.specifier).toBe('./card.css')
      expect(read(reference.location)).toBe(property)
      expect(read(reference.specifierLocation)).toBe('./card.css')
    },
  )
})

describe('Plural Angular external stylesheets', () => {
  it('preserves authored order and individual reference locations', () => {
    const { result, component, read } = analyze(
      'styleUrls: [\'./first.css\', "./second.scss", `./third.less`]',
    )

    expect(result.diagnostics).toEqual([])

    expect(
      result.externalStyleReferences.map((reference) => ({
        specifier: reference.specifier,
        languageId: reference.languageId,
        location: read(reference.location),
        specifierLocation: read(reference.specifierLocation),
        component: reference.component,
        scopes: reference.scopes,
      })),
    ).toEqual([
      {
        specifier: './first.css',
        languageId: 'css',
        location: "'./first.css'",
        specifierLocation: './first.css',
        component: component.declaration.location,
        scopes: [{ kind: 'unknown' }],
      },
      {
        specifier: './second.scss',
        languageId: 'scss',
        location: '"./second.scss"',
        specifierLocation: './second.scss',
        component: component.declaration.location,
        scopes: [{ kind: 'unknown' }],
      },
      {
        specifier: './third.less',
        languageId: 'less',
        location: '`./third.less`',
        specifierLocation: './third.less',
        component: component.declaration.location,
        scopes: [{ kind: 'unknown' }],
      },
    ])
  })

  it('preserves duplicate authored specifiers', () => {
    const { result } = analyze("styleUrls: ['./card.css', './card.css']")

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(2)

    expect(result.externalStyleReferences.map((reference) => reference.specifier)).toEqual([
      './card.css',
      './card.css',
    ])

    expect(result.externalStyleReferences[0]?.location).not.toEqual(
      result.externalStyleReferences[1]?.location,
    )
  })

  it('accepts a trailing array comma', () => {
    const { result } = analyze("styleUrls: ['./card.css',]")

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)
  })

  it.each(["'styleUrls': ['./card.css']", '["styleUrls"]: ["./card.css"]'])(
    'supports static property names: %s',
    (property) => {
      const { result } = analyze(property)

      expect(result.diagnostics).toEqual([])
      expect(result.externalStyleReferences).toHaveLength(1)
      expect(result.externalStyleReferences[0]?.specifier).toBe('./card.css')
    },
  )
})

describe('Unknown external stylesheet languages', () => {
  it.each([
    './card',
    './card.custom',
    './card.css.map',
    './card?file=theme.css',
    './card%2Ecss',
    './card.css ',
  ])('preserves %s without a language hint', (specifier) => {
    const { result, read } = analyze(`styleUrl: ${JSON.stringify(specifier)}`)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences[0]

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(reference.specifier).toBe(specifier)
    expect(reference).not.toHaveProperty('languageId')
    expect(read(reference.specifierLocation)).toBe(specifier)
  })

  it('preserves mixed known and unknown stylesheet languages', () => {
    const { result } = analyze("styleUrls: ['./card.css', './shared.custom', './theme.scss']")

    expect(result.diagnostics).toEqual([])

    expect(result.externalStyleReferences.map((reference) => reference.languageId)).toEqual([
      'css',
      undefined,
      'scss',
    ])

    expect(result.externalStyleReferences[1]).not.toHaveProperty('languageId')
  })
})

describe('Decoded external stylesheet specifiers', () => {
  it.each([
    [String.raw`'./card\x2ecss'`, './card.css', 'css'],
    [String.raw`'./card\u002escss'`, './card.scss', 'scss'],
    [String.raw`'./\u{1F3A8}.css'`, './🎨.css', 'css'],
    ['`./card\\\n.css`', './card.css', 'css'],
  ])(
    'preserves decoded specifiers and authored locations: %s',
    (expression, specifier, languageId) => {
      const property = `styleUrl: ${expression}`
      const { result, read } = analyze(property)

      expect(result.diagnostics).toEqual([])
      expect(result.externalStyleReferences).toHaveLength(1)

      const reference = result.externalStyleReferences[0]

      if (!reference) {
        throw new Error('Expected an external stylesheet reference')
      }

      expect(reference.specifier).toBe(specifier)
      expect(reference.languageId).toBe(languageId)
      expect(read(reference.location)).toBe(property)
      expect(read(reference.specifierLocation)).toBe(expression.slice(1, -1))
    },
  )

  it('preserves UTF-16 offsets after astral characters', () => {
    const { document, result, read } = analyze("selector: '🎨', styleUrl: './🎨.css'")

    const reference = result.externalStyleReferences[0]

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(result.diagnostics).toEqual([])
    expect(reference.specifierLocation.range.start.offset).toBe(
      document.content.indexOf('./🎨.css'),
    )
    expect(reference.specifierLocation.range.end.offset).toBe(
      document.content.indexOf('./🎨.css') + './🎨.css'.length,
    )
    expect(read(reference.specifierLocation)).toBe('./🎨.css')
  })

  it('preserves nonempty specifier whitespace', () => {
    const { result, read } = analyze("styleUrl: ' ./card.css'")

    const reference = result.externalStyleReferences[0]

    if (!reference) {
      throw new Error('Expected an external stylesheet reference')
    }

    expect(result.diagnostics).toEqual([])
    expect(reference.specifier).toBe(' ./card.css')
    expect(read(reference.specifierLocation)).toBe(' ./card.css')
  })
})

describe('Empty external stylesheet specifiers', () => {
  it.each(["''", '""', '``', "'   '", String.raw`'\t\n'`, "'\\\n'"])(
    'reports an empty specifier: %s',
    (expression) => {
      const { result, read } = analyze(`styleUrl: ${expression}`)

      expect(result.externalStyleReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = result.diagnostics[0]

      expect(diagnostic).toMatchObject({
        code: 'angular-empty-external-style-specifier',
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

describe('Unsupported singular external stylesheet values', () => {
  it.each([
    'stylesheet',
    'getStylesheet()',
    "'./' + filename",
    '`./${filename}.css`',
    "['./card.css']",
    '42',
    'true',
    'null',
    '{}',
    "'./card.css' as const",
  ])('reports an unsupported value: %s', (expression) => {
    const { result, read } = analyze(`styleUrl: ${expression}`)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-external-style',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })
})

describe('Unsupported plural external stylesheet values', () => {
  it.each([
    "'./card.css'",
    '`./card.css`',
    'stylesheets',
    'getStylesheets()',
    'null',
    '{}',
    '42',
    "['./card.css'] as const",
  ])('reports an unsupported array value: %s', (expression) => {
    const { result, read } = analyze(`styleUrls: ${expression}`)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-external-style-array',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })
})

describe('Partial external stylesheet extraction', () => {
  it.each([
    'stylesheet',
    'getStylesheet()',
    '...sharedStyles',
    "['./nested.css']",
    '`./${filename}.css`',
    'null',
    '42',
  ])('preserves static neighbors around %s', (expression) => {
    const { result, read } = analyze(`styleUrls: ['./first.css', ${expression}, './last.scss']`)

    expect(result.externalStyleReferences.map((reference) => reference.specifier)).toEqual([
      './first.css',
      './last.scss',
    ])

    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unsupported-external-style',
      severity: 'warning',
      source: 'angular',
    })

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe(expression)
  })

  it('reports independent invalid entries in authored order', () => {
    const { result, read } = analyze("styleUrls: [dynamic, '', './card.css', ...sharedStyles]")

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.externalStyleReferences[0]?.specifier).toBe('./card.css')

    expect(
      result.diagnostics.map((diagnostic) => ({
        code: diagnostic.code,
        location: diagnostic.location ? read(diagnostic.location) : undefined,
      })),
    ).toEqual([
      {
        code: 'angular-unsupported-external-style',
        location: 'dynamic',
      },
      {
        code: 'angular-empty-external-style-specifier',
        location: "''",
      },
      {
        code: 'angular-unsupported-external-style',
        location: '...sharedStyles',
      },
    ])
  })

  it.each([
    {
      expression: "[, './card.css']",
      count: 1,
      specifiers: ['./card.css'],
    },
    {
      expression: "['./card.css', , './shared.css']",
      count: 1,
      specifiers: ['./card.css', './shared.css'],
    },
    {
      expression: '[,,]',
      count: 2,
      specifiers: [],
    },
  ])('reports sparse array entries: $expression', ({ expression, count, specifiers }) => {
    const { result, read } = analyze(`styleUrls: ${expression}`)

    expect(result.externalStyleReferences.map((reference) => reference.specifier)).toEqual(
      specifiers,
    )

    expect(result.diagnostics).toHaveLength(count)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic).toMatchObject({
        code: 'angular-missing-external-style-entry',
        severity: 'warning',
        source: 'angular',
      })

      if (!diagnostic.location) {
        throw new Error('Expected a diagnostic location')
      }

      expect(read(diagnostic.location)).toBe(expression)
    }
  })
})

describe('Malformed external stylesheet strings', () => {
  it.each([String.raw`'\1'`, String.raw`'\xZZ'`, String.raw`'\uZZZZ'`, '`\\xZZ`'])(
    'rejects malformed static strings: %s',
    (expression) => {
      const { result, parserDiagnostics } = analyze(`styleUrl: ${expression}`, true)

      expect(parserDiagnostics).toHaveLength(1)
      expect(parserDiagnostics[0]).toMatchObject({
        code: 'angular-parse-error',
        severity: 'error',
        source: 'angular',
      })

      expect(result.externalStyleReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]?.code).toBe('angular-unsupported-external-style')
    },
  )
})

describe('Absent external stylesheet sources', () => {
  it.each([
    '',
    "template: '<div></div>'",
    "templateUrl: './card.html'",
    "styles: '.card {}'",
    "styles: ['.card {}']",
    'styleUrls: []',
  ])('returns no references for: %s', (properties) => {
    const { result, resolution } = analyze(properties)

    expect(resolution.diagnostics).toEqual([])
    expect(result).toEqual({
      externalStyleReferences: [],
      diagnostics: [],
    })
  })
})

describe('Unresolved external stylesheet sources', () => {
  it.each([
    "styleUrl: './card.css', styleUrls: ['./shared.css']",
    "styleUrl: './card.css', styleUrl: './shared.css'",
    "styleUrls: ['./card.css'], styleUrls: ['./shared.css']",
    "styleUrl: './card.css', ...sharedMetadata",
    "...sharedMetadata, styleUrls: ['./card.css']",
    "get styleUrl() { return './card.css' }",
    '[key]: value',
  ])('does not duplicate source resolution diagnostics: %s', (properties) => {
    const { result, resolution } = analyze(properties)

    expect(resolution.status).toBe('unresolved')
    expect(resolution.diagnostics.length).toBeGreaterThan(0)

    expect(result).toEqual({
      externalStyleReferences: [],
      diagnostics: [],
    })
  })
})

describe('External stylesheet component ownership', () => {
  it('preserves distinct owners for shared stylesheet specifiers', () => {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ styleUrl: './shared.css' })
class FirstComponent {}

@Component({ styleUrls: ['./shared.css', './second.scss'] })
class SecondComponent {}
`)

    expect(results).toHaveLength(2)

    for (const { component, result } of results) {
      expect(result.diagnostics).toEqual([])

      for (const reference of result.externalStyleReferences) {
        expect(reference.component).toEqual(component.declaration.location)
        expect(reference.scopes).toEqual([{ kind: 'unknown' }])
      }
    }

    const first = results[0]?.result.externalStyleReferences[0]
    const second = results[1]?.result.externalStyleReferences[0]

    if (!first?.component || !second?.component) {
      throw new Error('Expected distinct component owners')
    }

    expect(first.specifier).toBe('./shared.css')
    expect(second.specifier).toBe('./shared.css')
    expect(first.component).not.toEqual(second.component)
    expect(read(first.component)).toContain('class FirstComponent')
    expect(read(second.component)).toContain('class SecondComponent')
  })

  it('preserves ownership for anonymous default components', () => {
    const { results } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ styleUrl: './card.css' })
export default class {}
`)

    expect(results).toHaveLength(1)

    const entry = results[0]

    if (!entry) {
      throw new Error('Expected an Angular component')
    }

    expect(entry.result.diagnostics).toEqual([])
    expect(entry.result.externalStyleReferences).toHaveLength(1)
    expect(entry.component.declaration.name).toBeUndefined()
    expect(entry.result.externalStyleReferences[0]?.component).toEqual(
      entry.component.declaration.location,
    )
  })

  it.each([
    'ViewEncapsulation.Emulated',
    'ViewEncapsulation.None',
    'ViewEncapsulation.ShadowDom',
    'dynamicEncapsulation',
  ])('does not interpret encapsulation: %s', (expression) => {
    const { result } = analyze(`styleUrl: './card.css', encapsulation: ${expression}`)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.externalStyleReferences[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })

  it('extracts external references independently of inline styles', () => {
    const { result } = analyze("styles: ['.card {}', dynamicStyle], styleUrl: './shared.css'")

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.externalStyleReferences[0]?.specifier).toBe('./shared.css')
  })
})
