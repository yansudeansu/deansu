import { Attribute } from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { extractClassBindingName } from '../src/class-binding-name.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
  type AngularTemplateSource,
} from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function readLocation(document: SourceDocument, location: SourceLocation): string {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

function discover(source: AngularTemplateSource) {
  const parsed = parseAngularTemplate(source)
  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const index = createBindingIndex(transformed.nodes)

  return collectAuthoredElements(authored.rootNodes).flatMap(({ element }) =>
    element.attrs.flatMap((attribute) =>
      index.get(attribute.sourceSpan).map((binding) => ({
        attribute,
        binding,
        result: extractClassBindingName(attribute, binding, source),
      })),
    ),
  )
}

function external(content: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)

  return {
    document,
    source,
    entries: discover(source),
  }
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

  const angularSource = createAngularSource(document)
  const components = discoverComponents(requireValue(parsed.ast), angularSource)

  expect(components).toHaveLength(1)

  const analysis = analyzeComponent(requireValue(components[0]), angularSource)

  expect(analysis.diagnostics).toEqual([])

  const source = createInlineTemplateSource(document, requireValue(analysis.inlineTemplate))

  return {
    document,
    source,
    entries: discover(source),
  }
}

describe('extractClassBindingName', () => {
  describe('individual class names', () => {
    it.each([
      'active',
      'selected',
      'card-active',
      'card_active',
      'foo.bar',
      'foo:bar',
      'hover:bg-red-500',
      'foo&amp;bar',
      'Active',
      'ACTIVE',
      '123',
      'räksmörgås',
      '日本語',
      '🎨',
      'card\u00a0active',
      'class',
      'ngClass',
    ])('extracts bracket binding name %j', (name) => {
      const result = external(`<div [class.${name}]="enabled"></div>`)

      expect(result.entries).toHaveLength(1)

      expect(requireValue(result.entries[0]).result).toEqual({
        name,
        location: result.source.location(12, 12 + name.length),
      })
    })

    it.each([
      'active',
      'selected',
      'card-active',
      'foo.bar',
      'hover:bg-red-500',
      'räksmörgås',
      '🎨',
    ])('extracts longhand binding name %j', (name) => {
      const result = external(`<div bind-class.${name}="enabled"></div>`)

      expect(result.entries).toHaveLength(1)

      expect(requireValue(result.entries[0]).result).toEqual({
        name,
        location: result.source.location(16, 16 + name.length),
      })
    })

    it.each(['true', 'false', 'enabled', ''])(
      'extracts names independently of expression certainty: %j',
      (expression) => {
        const result = external(`<div [class.active]="${expression}"></div>`)

        expect(requireValue(result.entries[0]).result).toEqual({
          name: 'active',
          location: result.source.location(12, 18),
        })
      },
    )

    it('supports a binding without an explicit value', () => {
      const result = external('<div [class.active]></div>')

      expect(requireValue(result.entries[0]).result).toEqual({
        name: 'active',
        location: result.source.location(12, 18),
      })
    })
  })

  describe('source locations', () => {
    it('preserves distinct locations for repeated class names', () => {
      const result = external('<div [class.active]="first"></div><p [class.active]="second"></p>')

      expect(result.entries.map(({ result }) => result)).toEqual([
        {
          name: 'active',
          location: result.source.location(12, 18),
        },
        {
          name: 'active',
          location: result.source.location(44, 50),
        },
      ])
    })

    it('preserves multiline source positions', () => {
      const result = external('<div\n  [class.active]="enabled"></div>')
      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.location.range).toEqual({
        start: { offset: 14, line: 1, column: 9 },
        end: { offset: 20, line: 1, column: 15 },
      })
    })

    it('locates the binding name rather than matching expression text', () => {
      const result = external('<div [class.active]="active"></div>')

      expect(requireValue(result.entries[0]).result).toEqual({
        name: 'active',
        location: result.source.location(12, 18),
      })
    })

    it('preserves UTF-16 offsets', () => {
      const result = external('🎨<div [class.🚀]="enabled"></div>')

      expect(requireValue(result.entries[0]).result).toEqual({
        name: '🚀',
        location: result.source.location(14, 16),
      })
    })
  })

  describe('unrelated binding targets', () => {
    it.each([
      '[class]="classes"',
      '[attr.class]="classes"',
      '[ngClass]="classes"',
      '[style.active]="enabled"',
      '[title]="label"',
      '[(class)]="classes"',
      '[(ngClass)]="classes"',
      'class="{{ classes }}"',
      'ngClass="{{ classes }}"',
    ])('ignores %s', (markup) => {
      const result = external(`<div ${markup}></div>`)

      expect(result.entries).toHaveLength(1)
      expect(requireValue(result.entries[0]).result).toBeUndefined()
    })
  })

  describe('invalid or unreliable names', () => {
    it.each(['[class.]', '[class.foo bar]'])('rejects invalid individual class name %s', (name) => {
      const result = external(`<div ${name}="enabled"></div>`)

      expect(result.entries).toHaveLength(1)
      expect(requireValue(result.entries[0]).result).toBeUndefined()
    })

    it('rejects a missing authored key span', () => {
      const result = external('<div [class.active]="enabled"></div>')
      const { attribute, binding } = requireValue(result.entries[0])

      const withoutKeySpan = new Attribute(
        attribute.name,
        attribute.value,
        attribute.sourceSpan,
        undefined,
        attribute.valueSpan,
        undefined,
        undefined,
      )

      expect(extractClassBindingName(withoutKeySpan, binding, result.source)).toBeUndefined()
    })

    it('rejects mismatched authored and transformed names', () => {
      const result = external('<div [class.active]="enabled" [class.selected]="enabled"></div>')

      const first = requireValue(result.entries[0])
      const second = requireValue(result.entries[1])

      expect(
        extractClassBindingName(first.attribute, second.binding, result.source),
      ).toBeUndefined()
    })

    it('rejects an unrelated authored attribute with a class binding', () => {
      const result = external('<div [title]="label" [class.active]="enabled"></div>')

      const first = requireValue(result.entries[0])
      const second = requireValue(result.entries[1])

      expect(
        extractClassBindingName(first.attribute, second.binding, result.source),
      ).toBeUndefined()
    })
  })

  describe('inline templates', () => {
    it('maps bracket binding names to the TypeScript document', () => {
      const result = inline('`<div [class.active]="enabled"></div>`')
      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('active')
      expect(readLocation(result.document, name.location)).toBe('active')
    })

    it('maps longhand binding names to the TypeScript document', () => {
      const result = inline('`<div bind-class.selected="enabled"></div>`')
      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('selected')
      expect(readLocation(result.document, name.location)).toBe('selected')
    })

    it('maps escaped class name characters to their authored ranges', () => {
      const result = inline(String.raw`'<div [class.c\u0061rd]="enabled"></div>'`)

      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('card')
      expect(readLocation(result.document, name.location)).toBe(String.raw`c\u0061rd`)
    })

    it('maps escaped binding delimiters without including them', () => {
      const result = inline(String.raw`'<div \u005bclass.active\u005d="enabled"></div>'`)

      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('active')
      expect(readLocation(result.document, name.location)).toBe('active')
    })

    it('maps names across removed line continuations', () => {
      const result = inline("'<div [class.ca\\" + '\n' + 'rd]="enabled"></div>\'')

      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('card')
      expect(readLocation(result.document, name.location)).toBe('ca\\' + '\n' + 'rd')
    })

    it('maps escaped astral characters', () => {
      const result = inline(String.raw`'<div [class.\u{1F3A8}]="enabled"></div>'`)

      const name = requireValue(requireValue(result.entries[0]).result)

      expect(name.name).toBe('🎨')
      expect(readLocation(result.document, name.location)).toBe(String.raw`\u{1F3A8}`)
    })
  })
})
