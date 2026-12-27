import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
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

function inline(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: [
      '// 🎨',
      "import { Component } from '@angular/core'",
      `@Component({ template: ${expression} })`,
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

  const template = analysis.inlineTemplate

  if (!template) {
    throw new Error('Expected inline template')
  }

  return {
    document,
    template,
    source: createInlineTemplateSource(document, template),
  }
}

describe('createExternalTemplateSource', () => {
  it('preserves the original document', () => {
    const { document, source } = external('<div></div>')

    expect(source.document).toBe(document)
  })

  it('reads template-local content', () => {
    const { source } = external('<div class="card"></div>')

    expect(source.read(12, 16)).toBe('card')
  })

  it('resolves locations in the original document', () => {
    const { document, source } = external('<div class="card"></div>')

    expect(source.location(12, 16)).toEqual({
      uri: document.uri,
      range: {
        start: { offset: 12, line: 0, column: 12 },
        end: { offset: 16, line: 0, column: 16 },
      },
    })
  })

  it.each(['\n', '\r\n', '\r'])('preserves source positions after line ending %j', (lineEnding) => {
    const { source } = external(`<div>${lineEnding}card</div>`)
    const start = 5 + lineEnding.length

    expect(source.location(start, start + 4).range).toEqual({
      start: { offset: start, line: 1, column: 0 },
      end: { offset: start + 4, line: 1, column: 4 },
    })
  })

  it('counts UTF-16 code units', () => {
    const { source } = external('🎨card')

    expect(source.location(2, 6).range).toEqual({
      start: { offset: 2, line: 0, column: 2 },
      end: { offset: 6, line: 0, column: 6 },
    })
  })

  it('supports empty documents', () => {
    const { document, source } = external('')

    expect(source.read(0, 0)).toBe('')
    expect(source.location(0, 0)).toEqual({
      uri: document.uri,
      range: {
        start: { offset: 0, line: 0, column: 0 },
        end: { offset: 0, line: 0, column: 0 },
      },
    })
  })

  it.each([
    [-1, 0],
    [0, 5],
    [3, 2],
    [0.5, 2],
    [0, 2.5],
    [Number.NaN, 2],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects invalid range [%s, %s]', (start, end) => {
    const { source } = external('card')

    expect(() => source.location(start, end)).toThrow()
  })
})

describe('createInlineTemplateSource', () => {
  it('creates an HTML fragment containing the template value', () => {
    const { document, template, source } = inline('`<div class="card"></div>`')

    expect(source.document).toEqual({
      uri: `deansu-angular-template:${encodeURIComponent(document.uri)}:${template.contentLocation.range.start.offset}:${template.contentLocation.range.end.offset}`,
      languageId: 'html',
      content: '<div class="card"></div>',
    })
  })

  it('generates deterministic fragment URIs', () => {
    const { document, template, source } = inline('`<div></div>`')

    expect(createInlineTemplateSource(document, template).document.uri).toBe(source.document.uri)
  })

  it('reads template-local rather than TypeScript content', () => {
    const { source } = inline('`<div class="card"></div>`')

    expect(source.read(12, 16)).toBe('card')
  })

  it.each(["'<div></div>'", '"<div></div>"', '`<div></div>`'])(
    'maps unchanged template %s',
    (expression) => {
      const { document, template, source } = inline(expression)

      expect(template.mappedContent).toBeUndefined()
      expect(source.location(0, source.document.content.length)).toEqual(template.contentLocation)
      expect(source.location(0, 5).uri).toBe(document.uri)
    },
  )

  it('maps a class token to its original TypeScript location', () => {
    const { document, source } = inline('`<div class="card"></div>`')
    const start = document.content.indexOf('card')
    const location = source.location(12, 16)

    expect(location).toEqual({
      uri: document.uri,
      range: {
        start: {
          offset: start,
          line: 2,
          column: 36,
        },
        end: {
          offset: start + 4,
          line: 2,
          column: 40,
        },
      },
    })
  })

  it('maps escaped characters to their complete authored ranges', () => {
    const { document, template, source } = inline(String.raw`'<div class="c\u0061rd"></div>'`)

    expect(template.mappedContent).toBeDefined()
    expect(source.read(12, 16)).toBe('card')

    const location = source.location(12, 16)

    expect(location.uri).toBe(document.uri)
    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`c\u0061rd`,
    )
  })

  it('maps a single decoded character to its entire escape', () => {
    const { document, source } = inline(String.raw`'\u0061'`)
    const location = source.location(0, 1)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`\u0061`,
    )
  })

  it('maps decoded newlines to authored escapes', () => {
    const { document, source } = inline(String.raw`'first\nsecond'`)
    const location = source.location(5, 6)

    expect(source.read(5, 6)).toBe('\n')
    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`\n`,
    )
    expect(location.range.start.line).toBe(location.range.end.line)
  })

  it.each(['\r\n', '\r'])('maps normalized template literal line ending %j', (lineEnding) => {
    const { document, template, source } = inline('`first' + lineEnding + 'second`')

    expect(template.mappedContent).toBeDefined()
    expect(source.document.content).toBe('first\nsecond')

    const location = source.location(5, 6)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      lineEnding,
    )
  })

  it('maps both UTF-16 units of an escaped astral character', () => {
    const { document, source } = inline(String.raw`'\u{1F3A8}'`)

    expect(source.document.content).toBe('🎨')
    expect(source.location(0, 1)).toEqual(source.location(1, 2))

    const location = source.location(0, 2)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`\u{1F3A8}`,
    )
  })

  it.each(['\n', '\r\n', '\r'])('maps across a removed line continuation %j', (lineEnding) => {
    const expression = "'ca\\" + lineEnding + "rd'"
    const { document, source } = inline(expression)

    expect(source.document.content).toBe('card')

    const location = source.location(0, 4)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      'ca\\' + lineEnding + 'rd',
    )
  })

  it('anchors empty ranges to the following authored character', () => {
    const { document, source } = inline("'ca\\\nrd'")
    const location = source.location(2, 2)
    const offset = document.content.indexOf('rd')

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it('anchors EOF to the authored template content end', () => {
    const { template, source } = inline("'card\\\n'")

    expect(source.location(4, 4).range).toEqual({
      start: template.contentLocation.range.end,
      end: template.contentLocation.range.end,
    })
  })

  it.each(["''", '""', '``'])('supports empty inline template %s', (expression) => {
    const { template, source } = inline(expression)

    expect(source.document.content).toBe('')
    expect(source.location(0, 0)).toEqual(template.contentLocation)
  })

  it('anchors entirely removed content to the authored start', () => {
    const { template, source } = inline("'\\\n'")

    expect(source.document.content).toBe('')
    expect(template.mappedContent).toBeDefined()
    expect(source.location(0, 0).range).toEqual({
      start: template.contentLocation.range.start,
      end: template.contentLocation.range.start,
    })
  })

  it.each([
    [-1, 0],
    [0, 5],
    [3, 2],
    [0.5, 2],
    [0, 2.5],
    [Number.NaN, 2],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects invalid inline range [%s, %s]', (start, end) => {
    const { source } = inline("'card'")

    expect(() => source.location(start, end)).toThrow()
  })

  it('rejects inline content that does not match the document', () => {
    const { document, template } = inline("'card'")

    expect(() =>
      createInlineTemplateSource(document, {
        ...template,
        value: 'other',
      }),
    ).toThrow()
  })

  it('rejects decoded content that does not match its mapping', () => {
    const { document, template } = inline(String.raw`'c\u0061rd'`)

    expect(() =>
      createInlineTemplateSource(document, {
        ...template,
        value: 'other',
      }),
    ).toThrow()
  })

  it('rejects template locations belonging to another document', () => {
    const { document, template } = inline("'card'")

    expect(() =>
      createInlineTemplateSource({ ...document, uri: 'file:///other.component.ts' }, template),
    ).toThrow()
  })
})
