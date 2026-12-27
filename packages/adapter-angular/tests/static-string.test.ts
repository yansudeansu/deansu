import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { extractStaticString } from '../src/static-string.js'

function analyze(expression: string, allowDiagnostics = false) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: '// 🎨\nconst value = ' + expression + '\n',
  }

  const parsed = parseAngularDocument(document)

  if (!allowDiagnostics) {
    expect(parsed.diagnostics).toEqual([])
  }

  if (!parsed.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  const declaration = parsed.ast.program.body[0]

  if (declaration?.type !== 'VariableDeclaration') {
    throw new Error('Expected a variable declaration')
  }

  const node = declaration.declarations[0]?.init

  if (!node) {
    throw new Error('Expected a variable initializer')
  }

  const source = createAngularSource(document)

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  return {
    document,
    result: extractStaticString(node, source),
    diagnostics: parsed.diagnostics,
    read,
  }
}

describe('Angular static string extraction', () => {
  it.each([
    { expression: "'card'", value: 'card' },
    { expression: '"card"', value: 'card' },
    { expression: '`card`', value: 'card' },
    { expression: "''", value: '' },
    { expression: '""', value: '' },
    { expression: '``', value: '' },
    { expression: "'🎨 card'", value: '🎨 card' },
    {
      expression: '`<div>\n  card\n</div>`',
      value: '<div>\n  card\n</div>',
    },
  ])('extracts unchanged content: $expression', ({ expression, value }) => {
    const { result, read } = analyze(expression)

    if (!result) {
      throw new Error('Expected a static string')
    }

    expect(result.value).toBe(value)
    expect(read(result.location)).toBe(expression)
    expect(read(result.contentLocation)).toBe(value)
    expect(result).not.toHaveProperty('mappedContent')
  })

  it('preserves UTF-16 expression and content offsets', () => {
    const expression = "'🎨 card'"
    const { result, document } = analyze(expression)
    const offset = document.content.indexOf(expression)

    expect(result?.location).toEqual({
      uri: document.uri,
      range: {
        start: { line: 1, column: 14, offset },
        end: {
          line: 1,
          column: 14 + expression.length,
          offset: offset + expression.length,
        },
      },
    })

    expect(result?.contentLocation).toEqual({
      uri: document.uri,
      range: {
        start: {
          line: 1,
          column: 15,
          offset: offset + 1,
        },
        end: {
          line: 1,
          column: 14 + expression.length - 1,
          offset: offset + expression.length - 1,
        },
      },
    })
  })

  it('preserves multiline template content locations', () => {
    const { result } = analyze('`first\nsecond`')

    expect(result?.contentLocation.range.start).toMatchObject({
      line: 1,
      column: 15,
    })

    expect(result?.contentLocation.range.end).toMatchObject({
      line: 2,
      column: 6,
    })
  })
})

describe('Decoded Angular static strings', () => {
  it.each([
    {
      expression: String.raw`'a\nb'`,
      value: 'a\nb',
      raw: String.raw`a\nb`,
    },
    {
      expression: String.raw`"a\tb"`,
      value: 'a\tb',
      raw: String.raw`a\tb`,
    },
    {
      expression: String.raw`'a\'b'`,
      value: "a'b",
      raw: String.raw`a\'b`,
    },
    {
      expression: String.raw`'a\\b'`,
      value: 'a\\b',
      raw: String.raw`a\\b`,
    },
    {
      expression: String.raw`'\x63ard'`,
      value: 'card',
      raw: String.raw`\x63ard`,
    },
    {
      expression: String.raw`'\u0063ard'`,
      value: 'card',
      raw: String.raw`\u0063ard`,
    },
    {
      expression: String.raw`'\u{1F3A8}'`,
      value: '🎨',
      raw: String.raw`\u{1F3A8}`,
    },
    {
      expression: '`a\\nb`',
      value: 'a\nb',
      raw: String.raw`a\nb`,
    },
    {
      expression: '`a\\`b`',
      value: 'a`b',
      raw: 'a\\`b',
    },
    {
      expression: '`\\${value}`',
      value: '${value}',
      raw: '\\${value}',
    },
  ])('decodes and maps $expression', ({ expression, value, raw }) => {
    const { result, read } = analyze(expression)

    if (!result?.mappedContent) {
      throw new Error('Expected mapped static string content')
    }

    expect(result.value).toBe(value)
    expect(read(result.location)).toBe(expression)
    expect(read(result.contentLocation)).toBe(raw)
    expect(result.mappedContent.value).toBe(value)
    expect(result.mappedContent.ranges).toHaveLength(value.length)
  })

  it('maps an escaped newline to its complete authored range', () => {
    const { result } = analyze(String.raw`'a\nb'`)

    expect(result?.mappedContent).toEqual({
      value: 'a\nb',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 3 },
        { startOffset: 3, endOffset: 4 },
      ],
    })
  })

  it('maps both UTF-16 code units of an escaped astral character', () => {
    const { result } = analyze(String.raw`'\u{1F3A8}'`)

    expect(result?.mappedContent).toEqual({
      value: '🎨',
      ranges: [
        { startOffset: 0, endOffset: 9 },
        { startOffset: 0, endOffset: 9 },
      ],
    })
  })

  it.each(['\r\n', '\r'])('normalizes template line endings: %j', (lineEnding) => {
    const { result, read } = analyze('`a' + lineEnding + 'b`')

    if (!result?.mappedContent) {
      throw new Error('Expected mapped template content')
    }

    expect(result.value).toBe('a\nb')
    expect(read(result.contentLocation)).toBe('a' + lineEnding + 'b')

    expect(result.mappedContent.ranges).toEqual([
      { startOffset: 0, endOffset: 1 },
      { startOffset: 1, endOffset: 1 + lineEnding.length },
      {
        startOffset: 1 + lineEnding.length,
        endOffset: 2 + lineEnding.length,
      },
    ])
  })

  it.each(['\n', '\r\n', '\r'])('maps removed string line continuations: %j', (lineEnding) => {
    const { result } = analyze("'a\\" + lineEnding + "b'")

    expect(result?.mappedContent).toEqual({
      value: 'ab',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        {
          startOffset: 2 + lineEnding.length,
          endOffset: 3 + lineEnding.length,
        },
      ],
    })
  })

  it('maps removed template literal line continuations', () => {
    const { result } = analyze('`a\\\nb`')

    expect(result?.mappedContent).toEqual({
      value: 'ab',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 3, endOffset: 4 },
      ],
    })
  })

  it('preserves mapped content that decodes to an empty string', () => {
    const { result, read } = analyze("'\\\n'")

    if (!result) {
      throw new Error('Expected a static string')
    }

    expect(result.value).toBe('')
    expect(read(result.contentLocation)).toBe('\\\n')
    expect(result.mappedContent).toEqual({
      value: '',
      ranges: [],
    })
  })
})

describe('Unsupported Angular static string expressions', () => {
  it.each([
    'template',
    'createTemplate()',
    "'first' + 'second'",
    '`card ${variant}`',
    '`${value}`',
    'html`<div></div>`',
    'String.raw`card`',
    '42',
    'true',
    'null',
    'undefined',
    '[]',
    '{}',
    "'card' as const",
    "'card' satisfies string",
    'condition ? "first" : "second"',
  ])('does not evaluate unsupported expressions: %s', (expression) => {
    expect(analyze(expression).result).toBeUndefined()
  })
})

describe('Malformed Angular static strings', () => {
  it.each([
    String.raw`'\1'`,
    String.raw`'\07'`,
    String.raw`'\8'`,
    String.raw`'\9'`,
    String.raw`'\08'`,
    String.raw`'\xZZ'`,
    String.raw`'\uZZZZ'`,
    String.raw`'\u{110000}'`,
  ])('rejects recoverable malformed string literals: %s', (expression) => {
    const { result, diagnostics } = analyze(expression, true)

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      code: 'angular-parse-error',
      severity: 'error',
      source: 'angular',
    })

    expect(result).toBeUndefined()
  })

  it.each(['`\\1`', '`\\8`', '`\\xZZ`', '`\\uZZZZ`'])(
    'rejects recoverable malformed template literals: %s',
    (expression) => {
      const { result, diagnostics } = analyze(expression, true)

      expect(diagnostics).toHaveLength(1)
      expect(diagnostics[0]).toMatchObject({
        code: 'angular-parse-error',
        severity: 'error',
        source: 'angular',
      })

      expect(result).toBeUndefined()
    },
  )
})
