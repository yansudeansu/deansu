import { HtmlParser } from '@angular/compiler'
import { mapJavaScriptString } from '@deansu/adapter-utils'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createElementLocationResolver } from '../src/element-location.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
} from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function parse(content: string) {
  const document: SourceDocument = {
    uri: 'file:///component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)

  const parsed = new HtmlParser().parse(content, document.uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const elements = collectAuthoredElements(parsed.rootNodes)
  const resolve = createElementLocationResolver(source)

  return { document, elements, resolve }
}

function readLocation(document: SourceDocument, location: SourceLocation): string {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

function inspect(content: string) {
  const { document, elements, resolve } = parse(content)

  return elements.map(({ element }) => {
    const locations = resolve(element)

    return {
      name: element.name,
      location: readLocation(document, locations.location),
      startTag: readLocation(document, locations.startTagLocation),
      endTag:
        locations.endTagLocation === undefined
          ? undefined
          : readLocation(document, locations.endTagLocation),
    }
  })
}

describe('createElementLocationResolver', () => {
  describe('explicitly closed elements', () => {
    it.each([
      ['<div></div>', '<div>', '</div>'],
      ['<div>Content</div>', '<div>', '</div>'],
      ['<div class="card">Text</div>', '<div class="card">', '</div>'],
      ['<div>\nText\n</div>', '<div>', '</div>'],
      ['<div>\r\nText\r\n</div>', '<div>', '</div>'],
      ['<div>😀 日本語</div>', '<div>', '</div>'],
      ['<div><!-- comment --></div>', '<div>', '</div>'],
      ['<style>.card { color: red; }</style>', '<style>', '</style>'],
      ['<script>const value = 1;</script>', '<script>', '</script>'],
      ['<ng-template>Text</ng-template>', '<ng-template>', '</ng-template>'],
      ['<template>Text</template>', '<template>', '</template>'],
    ])('preserves authored locations for %s', (content, startTag, endTag) => {
      expect(inspect(content)).toEqual([
        {
          name: content.slice(1).split(/[\s>]/)[0],
          location: content,
          startTag,
          endTag,
        },
      ])
    })

    it('excludes surrounding whitespace', () => {
      expect(inspect('  <div>Text</div>  ')).toEqual([
        {
          name: 'div',
          location: '<div>Text</div>',
          startTag: '<div>',
          endTag: '</div>',
        },
      ])
    })

    it('preserves independent nested element locations', () => {
      expect(inspect('<section><div><span>Text</span></div></section>')).toEqual([
        {
          name: 'section',
          location: '<section><div><span>Text</span></div></section>',
          startTag: '<section>',
          endTag: '</section>',
        },
        {
          name: 'div',
          location: '<div><span>Text</span></div>',
          startTag: '<div>',
          endTag: '</div>',
        },
        {
          name: 'span',
          location: '<span>Text</span>',
          startTag: '<span>',
          endTag: '</span>',
        },
      ])
    })
  })

  describe('self-closing and void elements', () => {
    it.each([
      '<app-card />',
      '<app-card/>',
      '<div />',
      '<img src="image.png">',
      '<img src="image.png" />',
      '<br>',
      '<hr>',
      '<input disabled>',
    ])('omits a separate closing tag for %s', (content) => {
      const { document, elements, resolve } = parse(content)
      const { element } = requireValue(elements[0])
      const locations = resolve(element)

      expect(readLocation(document, locations.location)).toBe(content)
      expect(readLocation(document, locations.startTagLocation)).toBe(content)
      expect(locations).not.toHaveProperty('endTagLocation')
    })

    it('preserves a self-closing SVG element', () => {
      const elements = inspect('<svg><circle /></svg>')

      expect(elements[1]).toEqual({
        name: ':svg:circle',
        location: '<circle />',
        startTag: '<circle />',
        endTag: undefined,
      })
    })

    it('does not include following siblings in void element locations', () => {
      expect(inspect('<br><hr><input disabled>').map((element) => element.location)).toEqual([
        '<br>',
        '<hr>',
        '<input disabled>',
      ])
    })
  })

  describe('optional closing tags', () => {
    it('includes list item content without including the next item', () => {
      expect(inspect('<ul><li>One<li>Two</ul>')).toEqual([
        {
          name: 'ul',
          location: '<ul><li>One<li>Two</ul>',
          startTag: '<ul>',
          endTag: '</ul>',
        },
        {
          name: 'li',
          location: '<li>One',
          startTag: '<li>',
          endTag: undefined,
        },
        {
          name: 'li',
          location: '<li>Two',
          startTag: '<li>',
          endTag: undefined,
        },
      ])
    })

    it('includes paragraph content without including the next element', () => {
      expect(inspect('<p>Text<div>Next</div>')[0]).toEqual({
        name: 'p',
        location: '<p>Text',
        startTag: '<p>',
        endTag: undefined,
      })
    })

    it('preserves separate table cell extents', () => {
      const elements = inspect('<table><tr><td>One<td>Two</tr></table>')

      expect(elements.filter((element) => element.name === 'td')).toEqual([
        {
          name: 'td',
          location: '<td>One',
          startTag: '<td>',
          endTag: undefined,
        },
        {
          name: 'td',
          location: '<td>Two',
          startTag: '<td>',
          endTag: undefined,
        },
      ])
    })

    it('includes explicitly closed descendants', () => {
      const elements = inspect('<ul><li><span>One</span><li>Two</ul>')

      expect(elements[1]?.location).toBe('<li><span>One</span>')
    })
  })

  describe('unclosed and malformed elements', () => {
    it.each([
      '<div>',
      '<div>Text',
      '<div>😀',
      '<div>\r\nText',
      '<div><!-- comment -->',
      '<div><br>',
      '<div><span>Text</span>',
    ])('includes recoverable authored content in %s', (content) => {
      const { document, elements, resolve } = parse(content)
      const locations = resolve(requireValue(elements[0]).element)

      expect(readLocation(document, locations.location)).toBe(content)
      expect(readLocation(document, locations.startTagLocation)).toBe('<div>')
      expect(locations).not.toHaveProperty('endTagLocation')
    })

    it('includes recursively nested unclosed descendants', () => {
      expect(inspect('<section><div><span>Text')).toEqual([
        {
          name: 'section',
          location: '<section><div><span>Text',
          startTag: '<section>',
          endTag: undefined,
        },
        {
          name: 'div',
          location: '<div><span>Text',
          startTag: '<div>',
          endTag: undefined,
        },
        {
          name: 'span',
          location: '<span>Text',
          startTag: '<span>',
          endTag: undefined,
        },
      ])
    })

    it('excludes an unmatched closing tag', () => {
      expect(inspect('<div>Text</span>')[0]).toEqual({
        name: 'div',
        location: '<div>Text',
        startTag: '<div>',
        endTag: undefined,
      })
    })

    it('preserves an incomplete opening tag', () => {
      const content = '<div class="card"'

      expect(inspect(content)[0]).toEqual({
        name: 'div',
        location: content,
        startTag: content,
        endTag: undefined,
      })
    })
  })

  describe('control flow and ICU expressions', () => {
    it('includes a complete control-flow block in an unclosed element', () => {
      const content = '<section>@if (visible) { <div>Text</div> }'

      expect(inspect(content)[0]?.location).toBe(content)
    })

    it('includes recoverable content in an incomplete control-flow block', () => {
      const content = '<section>@if (visible) { <div>Text</div>'

      expect(inspect(content)[0]?.location).toBe(content)
    })

    it('preserves elements within control-flow blocks', () => {
      const content = '<section>@if (visible) { <div>Text</div> }</section>'

      expect(inspect(content)[1]).toEqual({
        name: 'div',
        location: '<div>Text</div>',
        startTag: '<div>',
        endTag: '</div>',
      })
    })

    it('includes ICU expressions in unclosed element locations', () => {
      const content = '<section>{count, plural, other {<span>Items</span>}}'

      expect(inspect(content)[0]?.location).toBe(content)
    })

    it('includes nested ICU expressions', () => {
      const content =
        '<section>{count, plural, other {{gender, select, other {<span>Items</span>}}}}'

      expect(inspect(content)[0]?.location).toBe(content)
    })
  })

  describe('resolver reuse', () => {
    it('returns consistent locations when resolving an element repeatedly', () => {
      const { elements, resolve } = parse('<section><div>Text')
      const { element } = requireValue(elements[0])

      expect(resolve(element)).toEqual(resolve(element))
    })

    it('supports resolving descendants before ancestors', () => {
      const { document, elements, resolve } = parse('<section><div><span>Text')

      const descendant = resolve(requireValue(elements[2]).element)
      const ancestor = resolve(requireValue(elements[0]).element)

      expect(readLocation(document, descendant.location)).toBe('<span>Text')
      expect(readLocation(document, ancestor.location)).toBe(document.content)
    })

    it('keeps independent template resolvers isolated', () => {
      const first = parse('<div>One')
      const second = parse('<div>Two longer')

      expect(
        readLocation(
          first.document,
          first.resolve(requireValue(first.elements[0]).element).location,
        ),
      ).toBe('<div>One')

      expect(
        readLocation(
          second.document,
          second.resolve(requireValue(second.elements[0]).element).location,
        ),
      ).toBe('<div>Two longer')
    })

    it('does not mutate authored elements', () => {
      const { elements, resolve } = parse('<div>Text')
      const { element } = requireValue(elements[0])

      Object.freeze(element.children)
      Object.freeze(element)

      expect(() => resolve(element)).not.toThrow()
    })
  })

  describe('original source mapping', () => {
    it('preserves external template offsets and line positions', () => {
      const { elements, resolve } = parse('\r\n  <div>😀</div>')
      const locations = resolve(requireValue(elements[0]).element)

      expect(locations.location.range.start).toEqual({
        offset: 4,
        line: 1,
        column: 2,
      })

      expect(locations.location.range.end.offset).toBe(17)
    })

    it.each([
      ['<div>Text</div>', '<div>Text</div>', '<div>', '</div>'],
      [String.raw`\u003cdiv>Text</div>`, '<div>Text</div>', String.raw`\u003cdiv>`, '</div>'],
      [String.raw`<div>Text\u003c/div>`, '<div>Text</div>', '<div>', String.raw`\u003c/div>`],
      [String.raw`<div>\nText`, '<div>\nText', '<div>', undefined],
    ])('maps inline template locations back to %s', (raw, value, startTag, endTag) => {
      const prefix = "const template = '"

      const document: SourceDocument = {
        uri: 'file:///component.ts',
        languageId: 'typescript',
        content: `${prefix}${raw}'`,
      }

      const location = createSourceLocationResolver(document)
      const contentLocation = location(prefix.length, prefix.length + raw.length)

      const mappedContent =
        raw === value ? undefined : requireValue(mapJavaScriptString(raw, value, 'string'))

      const source = createInlineTemplateSource(document, {
        value,
        location: location(prefix.length - 1, document.content.length),
        contentLocation,
        component: location(0, document.content.length),
        ...(mappedContent !== undefined ? { mappedContent } : {}),
      })

      const parsed = new HtmlParser().parse(source.document.content, source.document.uri)

      const elements = collectAuthoredElements(parsed.rootNodes)
      const resolve = createElementLocationResolver(source)
      const locations = resolve(requireValue(elements[0]).element)

      expect(readLocation(document, locations.location)).toBe(raw)
      expect(readLocation(document, locations.startTagLocation)).toBe(startTag)

      if (endTag === undefined) {
        expect(locations).not.toHaveProperty('endTagLocation')
      } else {
        expect(readLocation(document, requireValue(locations.endTagLocation))).toBe(endTag)
      }
    })
  })
})
