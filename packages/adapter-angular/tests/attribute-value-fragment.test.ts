import { Element, HtmlParser } from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueFragment } from '../src/attribute-value-fragment.js'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
  type AngularTemplateSource,
} from '../src/template-source-mapping.js'

function requireValue<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('Expected value')
  }

  return value
}

function attributeSource(source: AngularTemplateSource) {
  const parsed = new HtmlParser().parse(source.document.content, source.document.uri)

  expect(parsed.errors).toEqual([])

  const element = requireValue(
    parsed.rootNodes.find((node): node is Element => node instanceof Element),
  )

  return requireValue(createAttributeValueSource(requireValue(element.attrs[0]), source))
}

function external(value: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div class="${value}"></div>`,
  }

  return attributeSource(createExternalTemplateSource(document))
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

  const source = createAngularSource(document)
  const components = discoverComponents(requireValue(parsed.ast), source)

  expect(components).toHaveLength(1)

  const analysis = analyzeComponent(requireValue(components[0]), source)

  expect(analysis.diagnostics).toEqual([])

  return {
    document,
    source: attributeSource(
      createInlineTemplateSource(document, requireValue(analysis.inlineTemplate)),
    ),
  }
}

const invalidRanges = [
  [-1, 0],
  [0, -1],
  [0, 5],
  [3, 2],
  [5, 5],
  [0.5, 2],
  [0, 2.5],
  [Number.NaN, 2],
  [0, Number.NaN],
  [Number.NEGATIVE_INFINITY, 2],
  [0, Number.POSITIVE_INFINITY],
] as const

describe('createAttributeValueFragment', () => {
  describe('identity mapping', () => {
    it('creates a fragment with local offsets', () => {
      const source = external('card surface')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 12))

      expect(fragment.value).toBe('surface')
      expect(fragment.read(0, 7)).toBe('surface')
      expect(fragment.location(0, 7)).toEqual(source.location(5, 12))
    })

    it('maps individual ranges within a fragment', () => {
      const source = external('card surface')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 12))

      expect(fragment.read(0, 3)).toBe('sur')
      expect(fragment.read(3, 7)).toBe('face')
      expect(fragment.location(0, 3)).toEqual(source.location(5, 8))
      expect(fragment.location(3, 7)).toEqual(source.location(8, 12))
    })

    it('supports a complete attribute value', () => {
      const source = external('card')
      const fragment = requireValue(createAttributeValueFragment(source, 0, 4))

      expect(fragment.value).toBe(source.value)
      expect(fragment.read(0, 4)).toBe(source.read(0, 4))
      expect(fragment.location(0, 4)).toEqual(source.location(0, 4))
    })

    it('supports interpolation expression content', () => {
      const source = external('card {{ variant }}')
      const fragment = requireValue(createAttributeValueFragment(source, 7, 16))

      expect(fragment.value).toBe(' variant ')
      expect(fragment.read(1, 8)).toBe('variant')
      expect(fragment.location(1, 8)).toEqual(source.location(8, 15))
    })

    it('supports UTF-16 offsets', () => {
      const source = external('😀 card')
      const fragment = requireValue(createAttributeValueFragment(source, 0, 2))

      expect(fragment.value).toBe('😀')
      expect(fragment.read(0, 2)).toBe('😀')
      expect(fragment.location(0, 2)).toEqual(source.location(0, 2))
    })

    it('preserves multiline source locations', () => {
      const source = external('card\nsurface')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 12))

      expect(fragment.value).toBe('surface')
      expect(fragment.location(0, 7).range).toEqual({
        start: { offset: 17, line: 1, column: 0 },
        end: { offset: 24, line: 1, column: 7 },
      })
    })
  })

  describe('empty fragments and ranges', () => {
    it.each([0, 2, 4])('supports an empty fragment at %i', (offset) => {
      const source = external('card')
      const fragment = requireValue(createAttributeValueFragment(source, offset, offset))

      expect(fragment.value).toBe('')
      expect(fragment.read(0, 0)).toBe('')
      expect(fragment.location(0, 0)).toEqual(source.location(offset, offset))
    })

    it('supports an empty attribute value', () => {
      const source = external('')
      const fragment = requireValue(createAttributeValueFragment(source, 0, 0))

      expect(fragment.value).toBe('')
      expect(fragment.read(0, 0)).toBe('')
      expect(fragment.location(0, 0)).toEqual(source.location(0, 0))
    })

    it.each([0, 2, 7])('supports an empty local range at %i', (offset) => {
      const source = external('card surface')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 12))

      expect(fragment.read(offset, offset)).toBe('')
      expect(fragment.location(offset, offset)).toEqual(source.location(5 + offset, 5 + offset))
    })
  })

  describe('decoded mapping', () => {
    it('preserves authored entity spelling', () => {
      const source = external('card a&amp;b')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 8))

      expect(fragment.value).toBe('a&b')
      expect(fragment.read(0, 3)).toBe('a&amp;b')
      expect(fragment.read(1, 2)).toBe('&amp;')
      expect(fragment.location(1, 2)).toEqual(source.location(6, 7))
    })

    it('maps fragments following decoded entities', () => {
      const source = external('card&#32;surface')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 12))

      expect(fragment.value).toBe('surface')
      expect(fragment.read(0, 7)).toBe('surface')
      expect(fragment.location(0, 7).range).toMatchObject({
        start: { offset: 21 },
        end: { offset: 28 },
      })
    })

    it('preserves complete astral entities', () => {
      const source = external('card &#x1F3A8;')
      const fragment = requireValue(createAttributeValueFragment(source, 5, 7))

      expect(fragment.value).toBe('🎨')
      expect(fragment.read(0, 1)).toBe('&#x1F3A8;')
      expect(fragment.read(1, 2)).toBe('&#x1F3A8;')
      expect(fragment.location(0, 1)).toEqual(fragment.location(1, 2))
    })

    it('preserves authored newline sequences', () => {
      const source = external('card\r\nsurface')
      const fragment = requireValue(createAttributeValueFragment(source, 4, 5))

      expect(fragment.value).toBe('\n')
      expect(fragment.read(0, 1)).toBe('\r\n')
      expect(fragment.location(0, 1)).toEqual(source.location(4, 5))
    })

    it('preserves empty range anchors around entities', () => {
      const source = external('card&#32;surface')
      const fragment = requireValue(createAttributeValueFragment(source, 4, 5))

      expect(fragment.location(0, 0)).toEqual(source.location(4, 4))
      expect(fragment.location(1, 1)).toEqual(source.location(5, 5))
      expect(fragment.read(0, 0)).toBe('')
      expect(fragment.read(1, 1)).toBe('')
    })
  })

  describe('nested fragments', () => {
    it('composes fragment-local offsets', () => {
      const source = external('card surface active')
      const parent = requireValue(createAttributeValueFragment(source, 5, 19))
      const child = requireValue(createAttributeValueFragment(parent, 8, 14))

      expect(child.value).toBe('active')
      expect(child.read(0, 6)).toBe('active')
      expect(child.location(0, 6)).toEqual(source.location(13, 19))
    })

    it('composes nested fragments with decoded entities', () => {
      const source = external('card a&amp;b surface')
      const parent = requireValue(createAttributeValueFragment(source, 5, 16))
      const child = requireValue(createAttributeValueFragment(parent, 1, 2))

      expect(child.value).toBe('&')
      expect(child.read(0, 1)).toBe('&amp;')
      expect(child.location(0, 1)).toEqual(source.location(6, 7))
    })
  })

  describe('inline template composition', () => {
    it('preserves original TypeScript source locations', () => {
      const { document, source } = inline(String.raw`'<div class="card {{ v\u0061riant }}"></div>'`)

      const fragment = requireValue(createAttributeValueFragment(source, 7, 16))

      expect(fragment.value).toBe(' variant ')
      expect(fragment.read(1, 8)).toBe('variant')

      const location = fragment.location(1, 8)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        String.raw`v\u0061riant`,
      )
    })

    it('composes TypeScript escapes and HTML entity mappings', () => {
      const { document, source } = inline(String.raw`'<div class="card&#32;a\u0061&amp;b"></div>'`)

      const fragment = requireValue(createAttributeValueFragment(source, 5, 9))

      expect(fragment.value).toBe('aa&b')
      expect(fragment.read(0, 4)).toBe('aa&amp;b')

      const location = fragment.location(0, 4)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        String.raw`a\u0061&amp;b`,
      )
    })
  })

  describe('range validation', () => {
    it.each(invalidRanges)('rejects invalid fragment boundaries [%s, %s)', (start, end) => {
      expect(createAttributeValueFragment(external('card'), start, end)).toBeUndefined()
    })

    it.each(invalidRanges)('rejects invalid local ranges [%s, %s)', (start, end) => {
      const fragment = requireValue(
        createAttributeValueFragment(external('before card after'), 7, 11),
      )

      expect(() => fragment.location(start, end)).toThrow(RangeError)
      expect(() => fragment.read(start, end)).toThrow(RangeError)
    })

    it('prevents nested fragments from escaping their parent', () => {
      const source = external('card surface')
      const parent = requireValue(createAttributeValueFragment(source, 0, 4))

      expect(createAttributeValueFragment(parent, 0, 5)).toBeUndefined()
    })

    it('prevents empty fragments from reading neighboring content', () => {
      const source = external('card')
      const fragment = requireValue(createAttributeValueFragment(source, 2, 2))

      expect(() => fragment.read(0, 1)).toThrow(RangeError)
      expect(() => fragment.location(0, 1)).toThrow(RangeError)
    })
  })
})
