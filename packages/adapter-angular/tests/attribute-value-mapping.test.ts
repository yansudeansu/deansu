import { Element, HtmlParser } from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
} from '../src/template-source-mapping.js'
import type { AngularTemplateSource } from '../src/template-source-mapping.js'

function parseAttribute(source: AngularTemplateSource) {
  const parsed = new HtmlParser().parse(source.document.content, source.document.uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  expect(parsed.errors).toEqual([])

  const element = parsed.rootNodes.find((node): node is Element => node instanceof Element)

  const attribute = element?.attrs[0]

  if (!attribute) {
    throw new Error('Expected Angular attribute')
  }

  return attribute
}

function external(content: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)
  const attribute = parseAttribute(source)

  return {
    document,
    attribute,
    source,
    valueSource: createAttributeValueSource(attribute, source),
  }
}

function requiredValueSource(content: string) {
  const result = external(content)

  if (!result.valueSource) {
    throw new Error('Expected mapped Angular attribute value')
  }

  return result.valueSource
}

function inline(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: [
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

  if (!analysis.inlineTemplate) {
    throw new Error('Expected inline template')
  }

  const source = createInlineTemplateSource(document, analysis.inlineTemplate)

  const attribute = parseAttribute(source)
  const valueSource = createAttributeValueSource(attribute, source)

  if (!valueSource) {
    throw new Error('Expected mapped inline attribute value')
  }

  return { document, valueSource }
}

describe('createAttributeValueSource', () => {
  describe('identity mapping', () => {
    it.each([
      'card surface',
      'card\nsurface',
      'card\tsurface',
      'card\0surface',
      'card&amp',
      'card&amp=surface',
      'card {{ variant }}',
      '🎨card',
    ])('preserves Angular value %j', (value) => {
      const valueSource = requiredValueSource(`<div class="${value}"></div>`)

      expect(valueSource.value).toBe(value)
      expect(valueSource.location(0, value.length).range).toMatchObject({
        start: { offset: 12 },
        end: { offset: 12 + value.length },
      })
    })

    it('maps individual class tokens', () => {
      const valueSource = requiredValueSource('<div class="card surface"></div>')

      expect(valueSource.location(0, 4)).toEqual({
        uri: 'file:///card.component.html',
        range: {
          start: { offset: 12, line: 0, column: 12 },
          end: { offset: 16, line: 0, column: 16 },
        },
      })

      expect(valueSource.location(5, 12).range).toMatchObject({
        start: { offset: 17 },
        end: { offset: 24 },
      })
    })

    it('supports unquoted values', () => {
      const valueSource = requiredValueSource('<div class=card></div>')

      expect(valueSource.value).toBe('card')
      expect(valueSource.location(0, 4).range).toMatchObject({
        start: { offset: 11 },
        end: { offset: 15 },
      })
    })

    it('supports empty quoted values', () => {
      const valueSource = requiredValueSource('<div class=""></div>')

      expect(valueSource.value).toBe('')
      expect(valueSource.location(0, 0).range).toMatchObject({
        start: { offset: 12 },
        end: { offset: 12 },
      })
    })

    it('does not invent a value span for valueless attributes', () => {
      const { attribute, valueSource } = external('<div class></div>')

      expect(attribute.value).toBe('')
      expect(attribute.valueSpan).toBeUndefined()
      expect(valueSource).toBeUndefined()
    })
  })

  describe('decoded mapping', () => {
    it.each([
      ['card&#32;surface', 'card surface'],
      ['card&#x20;surface', 'card surface'],
      ['card&amp;surface', 'card&surface'],
      ['&quot;card&quot;', '"card"'],
      ['&#x1F3A8;card', '🎨card'],
      ['&NotEqualTilde;', '≂̸'],
      ['card\r\nsurface', 'card\nsurface'],
      ['card\rsurface', 'card\nsurface'],
      ['card&#13;surface', 'card\rsurface'],
      ['card&amp;amp;', 'card&amp;'],
      ['card&#32;surface\r\nactive', 'card surface\nactive'],
      ['card&#32;{{ variant }}', 'card {{ variant }}'],
      ["card {{ 'a&amp;b' }}", "card {{ 'a&b' }}"],
    ])('maps %j to %j', (raw, decoded) => {
      const valueSource = requiredValueSource(`<div class="${raw}"></div>`)

      expect(valueSource.value).toBe(decoded)
      expect(valueSource.location(0, decoded.length).range).toMatchObject({
        start: { offset: 12 },
        end: { offset: 12 + raw.length },
      })
    })

    it('maps a decoded entity to its complete authored range', () => {
      const valueSource = requiredValueSource('<div class="card&#32;surface"></div>')

      expect(valueSource.location(4, 5).range).toMatchObject({
        start: { offset: 16 },
        end: { offset: 21 },
      })
    })

    it('maps tokens following decoded entities', () => {
      const valueSource = requiredValueSource('<div class="card&#32;surface"></div>')

      expect(valueSource.location(5, 12).range).toMatchObject({
        start: { offset: 21 },
        end: { offset: 28 },
      })
    })

    it('maps both UTF-16 units of an astral entity', () => {
      const valueSource = requiredValueSource('<div class="&#x1F3A8;card"></div>')

      expect(valueSource.location(0, 1)).toEqual(valueSource.location(1, 2))

      expect(valueSource.location(0, 2).range).toMatchObject({
        start: { offset: 12 },
        end: { offset: 21 },
      })
    })

    it('maps both characters of a multi-code-point entity', () => {
      const valueSource = requiredValueSource('<div class="&NotEqualTilde;"></div>')

      expect(valueSource.location(0, 1)).toEqual(valueSource.location(1, 2))
    })

    it('preserves authored line and column positions', () => {
      const valueSource = requiredValueSource('<div class="card\r\nsurface"></div>')

      expect(valueSource.location(5, 12).range).toEqual({
        start: { offset: 18, line: 1, column: 0 },
        end: { offset: 25, line: 1, column: 7 },
      })
    })

    it('anchors empty ranges to the following authored character', () => {
      const valueSource = requiredValueSource('<div class="card&#32;surface"></div>')

      expect(valueSource.location(4, 4).range).toMatchObject({
        start: { offset: 16 },
        end: { offset: 16 },
      })

      expect(valueSource.location(5, 5).range).toMatchObject({
        start: { offset: 21 },
        end: { offset: 21 },
      })
    })

    it('anchors EOF to the authored attribute value end', () => {
      const valueSource = requiredValueSource('<div class="card&#32;"></div>')

      expect(valueSource.location(5, 5).range).toMatchObject({
        start: { offset: 21 },
        end: { offset: 21 },
      })
    })
  })

  describe('unsupported decoding differences', () => {
    it.each(['card&#32;surface\0', 'card&#32;surface&amp', 'card&#0;surface', 'card&#128;surface'])(
      'rejects unreliable mapping for %j',
      (value) => {
        const { valueSource } = external(`<div class="${value}"></div>`)

        expect(valueSource).toBeUndefined()
      },
    )
  })

  describe('range validation', () => {
    it.each(['card', 'c&#97;rd'])('rejects invalid ranges for %j', (value) => {
      const valueSource = requiredValueSource(`<div class="${value}"></div>`)

      const ranges = [
        [-1, 0],
        [0, 5],
        [3, 2],
        [0.5, 2],
        [0, 2.5],
        [Number.NaN, 2],
        [0, Number.POSITIVE_INFINITY],
      ] as const

      for (const [start, end] of ranges) {
        expect(() => valueSource.location(start, end)).toThrow(RangeError)
      }
    })
  })

  describe('inline template composition', () => {
    it('maps unchanged attributes to the TypeScript document', () => {
      const { document, valueSource } = inline('`<div class="card"></div>`')

      const location = valueSource.location(0, 4)

      expect(location.uri).toBe(document.uri)
      expect(location.range.start.offset).toBe(document.content.indexOf('card'))
    })

    it('composes HTML entity and TypeScript escape mappings', () => {
      const { document, valueSource } = inline(
        String.raw`'<div class="c\u0061rd&#32;surface"></div>'`,
      )

      expect(valueSource.value).toBe('card surface')

      const cases = [
        [0, 4, String.raw`c\u0061rd`],
        [4, 5, '&#32;'],
        [5, 12, 'surface'],
        [0, 12, String.raw`c\u0061rd&#32;surface`],
      ] as const

      for (const [start, end, authored] of cases) {
        const location = valueSource.location(start, end)

        expect(location.uri).toBe(document.uri)
        expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
          authored,
        )
      }
    })

    it('composes decoded attribute newlines with TypeScript escapes', () => {
      const { document, valueSource } = inline(String.raw`'<div class="card\r\nsurface"></div>'`)

      expect(valueSource.value).toBe('card\nsurface')

      const location = valueSource.location(4, 5)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        String.raw`\r\n`,
      )
    })
  })
})

describe('AngularAttributeValueSource.read', () => {
  describe('identity mapping', () => {
    it.each([
      'card surface',
      'card\nsurface',
      'card\tsurface',
      'card\0surface',
      'card&amp',
      '🎨card',
      '',
    ])('preserves authored value %j', (value) => {
      const valueSource = requiredValueSource(`<div class="${value}"></div>`)

      expect(valueSource.read(0, value.length)).toBe(value)
    })

    it('reads individual ranges', () => {
      const valueSource = requiredValueSource('<div class="card surface"></div>')

      expect(valueSource.read(0, 4)).toBe('card')
      expect(valueSource.read(4, 5)).toBe(' ')
      expect(valueSource.read(5, 12)).toBe('surface')
    })

    it('reads unquoted attribute values', () => {
      const valueSource = requiredValueSource('<div class=card></div>')

      expect(valueSource.read(0, 4)).toBe('card')
    })

    it('reads empty ranges', () => {
      const valueSource = requiredValueSource('<div class="card"></div>')

      expect(valueSource.read(0, 0)).toBe('')
      expect(valueSource.read(2, 2)).toBe('')
      expect(valueSource.read(4, 4)).toBe('')
    })
  })

  describe('decoded mapping', () => {
    it.each([
      ['card&#32;surface', 'card surface'],
      ['card&#x20;surface', 'card surface'],
      ['card&amp;surface', 'card&surface'],
      ['&quot;card&quot;', '"card"'],
      ['&#x1F3A8;card', '🎨card'],
      ['&NotEqualTilde;', '≂̸'],
      ['card\r\nsurface', 'card\nsurface'],
      ['card\rsurface', 'card\nsurface'],
      ['card&#13;surface', 'card\rsurface'],
      ['card&amp;amp;', 'card&amp;'],
      ['card&#32;surface\r\nactive', 'card surface\nactive'],
    ])('preserves authored spelling %j', (raw, decoded) => {
      const valueSource = requiredValueSource(`<div class="${raw}"></div>`)

      expect(valueSource.value).toBe(decoded)
      expect(valueSource.read(0, decoded.length)).toBe(raw)
    })

    it('reads individual ranges around decoded entities', () => {
      const valueSource = requiredValueSource('<div class="card&#32;surface"></div>')

      expect(valueSource.read(0, 4)).toBe('card')
      expect(valueSource.read(4, 5)).toBe('&#32;')
      expect(valueSource.read(5, 12)).toBe('surface')
      expect(valueSource.read(3, 6)).toBe('d&#32;s')
    })

    it('reads authored expression spelling', () => {
      const valueSource = requiredValueSource('<div [class]="state&#46;active"></div>')

      expect(valueSource.value).toBe('state.active')
      expect(valueSource.read(0, 12)).toBe('state&#46;active')
      expect(valueSource.read(5, 6)).toBe('&#46;')
      expect(valueSource.read(6, 12)).toBe('active')
    })

    it('preserves complete astral entities for either UTF-16 unit', () => {
      const valueSource = requiredValueSource('<div class="&#x1F3A8;card"></div>')

      expect(valueSource.read(0, 1)).toBe('&#x1F3A8;')
      expect(valueSource.read(1, 2)).toBe('&#x1F3A8;')
      expect(valueSource.read(0, 2)).toBe('&#x1F3A8;')
    })

    it('preserves complete multi-code-point entities', () => {
      const valueSource = requiredValueSource('<div class="&NotEqualTilde;"></div>')

      expect(valueSource.read(0, 1)).toBe('&NotEqualTilde;')
      expect(valueSource.read(1, 2)).toBe('&NotEqualTilde;')
      expect(valueSource.read(0, 2)).toBe('&NotEqualTilde;')
    })

    it('preserves authored newline sequences', () => {
      const valueSource = requiredValueSource('<div class="card\r\nsurface"></div>')

      expect(valueSource.read(4, 5)).toBe('\r\n')
    })

    it('reads empty ranges around decoded entities', () => {
      const valueSource = requiredValueSource('<div class="card&#32;surface"></div>')

      expect(valueSource.read(0, 0)).toBe('')
      expect(valueSource.read(4, 4)).toBe('')
      expect(valueSource.read(5, 5)).toBe('')
      expect(valueSource.read(12, 12)).toBe('')
    })

    it('reads an empty range at decoded EOF', () => {
      const valueSource = requiredValueSource('<div class="card&#32;"></div>')

      expect(valueSource.read(5, 5)).toBe('')
    })
  })

  describe('range validation', () => {
    it.each(['card', 'c&#97;rd'])('rejects invalid ranges for %j', (value) => {
      const valueSource = requiredValueSource(`<div class="${value}"></div>`)

      const ranges = [
        [-1, 0],
        [0, 5],
        [3, 2],
        [0.5, 2],
        [0, 2.5],
        [Number.NaN, 2],
        [0, Number.POSITIVE_INFINITY],
      ] as const

      for (const [start, end] of ranges) {
        expect(() => valueSource.read(start, end)).toThrow(RangeError)
      }
    })
  })

  describe('inline template composition', () => {
    it('reads unchanged inline attribute values', () => {
      const { valueSource } = inline('`<div class="card"></div>`')

      expect(valueSource.read(0, 4)).toBe('card')
    })

    it('reads decoded TypeScript content while preserving HTML entities', () => {
      const { document, valueSource } = inline(
        String.raw`'<div class="c\u0061rd&#32;surface"></div>'`,
      )

      expect(valueSource.value).toBe('card surface')
      expect(valueSource.read(0, 4)).toBe('card')
      expect(valueSource.read(4, 5)).toBe('&#32;')
      expect(valueSource.read(5, 12)).toBe('surface')
      expect(valueSource.read(0, 12)).toBe('card&#32;surface')

      const location = valueSource.location(0, 12)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        String.raw`c\u0061rd&#32;surface`,
      )
    })

    it('preserves template-relative newlines decoded from TypeScript', () => {
      const { document, valueSource } = inline(String.raw`'<div class="card\r\nsurface"></div>'`)

      expect(valueSource.value).toBe('card\nsurface')
      expect(valueSource.read(4, 5)).toBe('\r\n')

      const location = valueSource.location(4, 5)

      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        String.raw`\r\n`,
      )
    })
  })
})
