import {
  HtmlParser,
  ParseError,
  ParseErrorLevel,
  ParseLocation,
  ParseSourceFile,
  ParseSourceSpan,
  parseTemplate,
} from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import {
  createTemplateDiagnostic,
  createTemplateParseFailure,
  normalizeTemplateDiagnostics,
} from '../src/template-diagnostic.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
} from '../src/template-source-mapping.js'

function external(content: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  return {
    document,
    source: createExternalTemplateSource(document),
  }
}

function createError(
  document: SourceDocument,
  start: number,
  end: number,
  message = 'Invalid template',
  level = ParseErrorLevel.ERROR,
): ParseError {
  const file = new ParseSourceFile(document.content, document.uri)

  return new ParseError(
    new ParseSourceSpan(
      new ParseLocation(file, start, 0, start),
      new ParseLocation(file, end, 0, end),
    ),
    message,
    level,
  )
}

describe('createTemplateDiagnostic', () => {
  it('normalizes an Angular parser error', () => {
    const { document, source } = external('<div></span></div>')

    const parsed = new HtmlParser().parse(document.content, document.uri)

    expect(parsed.errors).toHaveLength(1)

    const error = parsed.errors[0]

    if (!error) {
      throw new Error('Expected Angular parser error')
    }

    expect(createTemplateDiagnostic(error, source)).toEqual({
      code: 'angular-template-parse-error',
      severity: 'error',
      message: error.msg,
      source: 'angular',
      location: {
        uri: document.uri,
        range: {
          start: { offset: 5, line: 0, column: 5 },
          end: { offset: 12, line: 0, column: 12 },
        },
      },
    })
  })

  it('preserves warning severity', () => {
    const { document, source } = external('<div></div>')

    const error = createError(document, 0, 5, 'Template warning', ParseErrorLevel.WARNING)

    expect(createTemplateDiagnostic(error, source)).toEqual({
      code: 'angular-template-parse-warning',
      severity: 'warning',
      message: 'Template warning',
      source: 'angular',
      location: source.location(0, 5),
    })
  })

  it('preserves zero-length ranges', () => {
    const { document, source } = external('<div>')

    const error = createError(document, 2, 2)

    expect(createTemplateDiagnostic(error, source).location).toEqual(source.location(2, 2))
  })

  it('preserves zero-length EOF ranges', () => {
    const { document, source } = external('<div>')

    const error = createError(document, 5, 5)

    expect(createTemplateDiagnostic(error, source).location).toEqual(source.location(5, 5))
  })

  it('supports diagnostics in empty templates', () => {
    const { document, source } = external('')

    const error = createError(document, 0, 0)

    expect(createTemplateDiagnostic(error, source).location).toEqual(source.location(0, 0))
  })

  it.each([
    [-1, 2],
    [0, 6],
    [3, 2],
    [0.5, 2],
    [0, 2.5],
    [Number.NaN, 2],
    [0, Number.NaN],
    [Number.NEGATIVE_INFINITY, 2],
    [0, Number.POSITIVE_INFINITY],
  ])('omits invalid source range [%s, %s]', (start, end) => {
    const { document, source } = external('<div>')

    const error = createError(document, start, end)

    expect(createTemplateDiagnostic(error, source)).toEqual({
      code: 'angular-template-parse-error',
      severity: 'error',
      message: 'Invalid template',
      source: 'angular',
    })
  })

  it('preserves warnings with invalid source ranges', () => {
    const { document, source } = external('<div>')

    const error = createError(document, -1, 2, 'Template warning', ParseErrorLevel.WARNING)

    expect(createTemplateDiagnostic(error, source)).toEqual({
      code: 'angular-template-parse-warning',
      severity: 'warning',
      message: 'Template warning',
      source: 'angular',
    })
  })

  it('maps multiline diagnostics across CRLF line endings', () => {
    const { document, source } = external('<div>\r\n  </span>\r\n</div>')

    const start = document.content.indexOf('</span>')
    const error = createError(document, start, start + 7)

    expect(createTemplateDiagnostic(error, source).location).toEqual({
      uri: document.uri,
      range: {
        start: { offset: start, line: 1, column: 2 },
        end: { offset: start + 7, line: 1, column: 9 },
      },
    })
  })

  it('preserves authored entity ranges in expression diagnostics', () => {
    const { document, source } = external('<div [class]="&#32;&#32;("></div>')

    const parsed = parseTemplate(document.content, document.uri, {
      alwaysAttemptHtmlToR3AstConversion: true,
    })

    expect(parsed.errors).toHaveLength(2)

    for (const error of parsed.errors ?? []) {
      const diagnostic = createTemplateDiagnostic(error, source)

      expect(diagnostic.location).toEqual(source.location(14, 25))
    }
  })
})

describe('normalizeTemplateDiagnostics', () => {
  it('returns no diagnostics for an empty error collection', () => {
    const { source } = external('')

    expect(normalizeTemplateDiagnostics([], source)).toEqual([])
  })

  it('deduplicates errors reported by both parsers', () => {
    const { document, source } = external('<div></span></div>')

    const authored = new HtmlParser().parse(document.content, document.uri)

    const transformed = parseTemplate(document.content, document.uri, {
      alwaysAttemptHtmlToR3AstConversion: true,
    })

    expect(authored.errors).toHaveLength(1)
    expect(transformed.errors).toHaveLength(1)

    const diagnostics = normalizeTemplateDiagnostics(
      [...authored.errors, ...(transformed.errors ?? [])],
      source,
    )

    expect(diagnostics).toHaveLength(1)
  })

  it('preserves different messages at identical locations', () => {
    const { document, source } = external('<div>')

    const diagnostics = normalizeTemplateDiagnostics(
      [createError(document, 0, 5, 'First error'), createError(document, 0, 5, 'Second error')],
      source,
    )

    expect(diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      'First error',
      'Second error',
    ])
  })

  it('preserves identical messages at different locations', () => {
    const { document, source } = external('<div>')

    const diagnostics = normalizeTemplateDiagnostics(
      [createError(document, 0, 2), createError(document, 2, 5)],
      source,
    )

    expect(diagnostics.map((diagnostic) => diagnostic.location)).toEqual([
      source.location(0, 2),
      source.location(2, 5),
    ])
  })

  it('preserves identical messages with different severities', () => {
    const { document, source } = external('<div>')

    const diagnostics = normalizeTemplateDiagnostics(
      [
        createError(document, 0, 5),
        createError(document, 0, 5, 'Invalid template', ParseErrorLevel.WARNING),
      ],
      source,
    )

    expect(diagnostics.map((diagnostic) => diagnostic.severity)).toEqual(['error', 'warning'])
  })

  it('preserves first occurrence order', () => {
    const { document, source } = external('<div>')

    const first = createError(document, 3, 5, 'First')
    const second = createError(document, 0, 2, 'Second')
    const third = createError(document, 2, 3, 'Third')

    const diagnostics = normalizeTemplateDiagnostics([first, second, first, third, second], source)

    expect(diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      'First',
      'Second',
      'Third',
    ])
  })

  it('deduplicates repeated warnings', () => {
    const { document, source } = external('<div>')

    const warning = createError(document, 0, 5, 'Template warning', ParseErrorLevel.WARNING)

    const diagnostics = normalizeTemplateDiagnostics([warning, warning], source)

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.severity).toBe('warning')
  })

  it('deduplicates repeated errors with invalid ranges', () => {
    const { document, source } = external('<div>')

    const error = createError(document, -1, 2)

    const diagnostics = normalizeTemplateDiagnostics([error, error], source)

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.location).toBeUndefined()
  })
})

describe('createTemplateParseFailure', () => {
  it.each(['authored', 'transformed'] as const)(
    'normalizes an exception from the %s parser',
    (parser) => {
      expect(createTemplateParseFailure(new Error('Unexpected parser failure'), parser)).toEqual({
        code: 'angular-template-parse-failed',
        severity: 'error',
        message: `Angular ${parser} template parsing failed: Unexpected parser failure`,
        source: 'angular',
      })
    },
  )

  it.each([
    ['Unexpected failure', 'Unexpected failure'],
    [42, '42'],
    [null, 'null'],
    [undefined, 'undefined'],
  ])('normalizes non-Error exception %j', (error, message) => {
    expect(createTemplateParseFailure(error, 'authored')).toEqual({
      code: 'angular-template-parse-failed',
      severity: 'error',
      message: `Angular authored template parsing failed: ${message}`,
      source: 'angular',
    })
  })
})

describe('inline template diagnostic mapping', () => {
  it('maps decoded template diagnostics to original TypeScript', () => {
    const document: SourceDocument = {
      uri: 'file:///card.component.ts',
      languageId: 'typescript',
      content: [
        "import { Component } from '@angular/core'",
        String.raw`@Component({ template: '<div>\n</sp\u0061n></div>' })`,
        'class CardComponent {}',
      ].join('\n'),
    }

    const parsed = parseAngularDocument(document)

    expect(parsed.diagnostics).toEqual([])

    if (!parsed.ast) {
      throw new Error('Expected parsed component document')
    }

    const angularSource = createAngularSource(document)
    const components = discoverComponents(parsed.ast, angularSource)

    expect(components).toHaveLength(1)

    const component = components[0]

    if (!component) {
      throw new Error('Expected Angular component')
    }

    const analysis = analyzeComponent(component, angularSource)

    expect(analysis.diagnostics).toEqual([])

    if (!analysis.inlineTemplate) {
      throw new Error('Expected inline template')
    }

    const source = createInlineTemplateSource(document, analysis.inlineTemplate)

    const authored = new HtmlParser().parse(source.document.content, source.document.uri)

    expect(authored.errors).toHaveLength(1)

    const diagnostics = normalizeTemplateDiagnostics(authored.errors, source)

    expect(diagnostics).toHaveLength(1)

    const location = diagnostics[0]?.location

    if (!location) {
      throw new Error('Expected mapped diagnostic location')
    }

    const raw = String.raw`</sp\u0061n>`
    const start = document.content.indexOf(raw)

    expect(location.uri).toBe(document.uri)
    expect(location.range.start.offset).toBe(start)
    expect(location.range.end.offset).toBe(start + raw.length)
    expect(location.range.start.line).toBe(1)
    expect(location.range.end.line).toBe(1)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(raw)
  })
})
