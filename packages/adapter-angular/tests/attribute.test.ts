import { Attribute, HtmlParser, parseTemplate } from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { mapJavaScriptString } from '@deansu/adapter-utils'
import { describe, expect, it } from 'vitest'
import { normalizeAttributes } from '../src/attribute.js'
import { resolveAttribute } from '../src/attribute-resolution.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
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

function resolveAttributes(source: AngularTemplateSource, nonBindable = false) {
  const { content, uri } = source.document

  const authored = new HtmlParser().parse(content, uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const transformed = parseTemplate(content, uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  const index = createBindingIndex(transformed.nodes)

  return collectAuthoredElements(authored.rootNodes)
    .flatMap(({ element }) => element.attrs)
    .map((attribute) => resolveAttribute(attribute, index, nonBindable))
}

function normalize(content: string, nonBindable = false) {
  const document: SourceDocument = {
    uri: 'file:///component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)
  const resolutions = resolveAttributes(source, nonBindable)

  return {
    document,
    source,
    resolutions,
    ...normalizeAttributes(resolutions, source),
  }
}

describe('normalizeAttributes', () => {
  describe('static attributes', () => {
    it.each([
      ['class="card surface"', 'class', 'card surface'],
      ['id="main"', 'id', 'main'],
      ["title='Hello'", 'title', 'Hello'],
      ['class=card', 'class', 'card'],
      ['disabled', 'disabled', ''],
      ['hidden=""', 'hidden', ''],
      ['CLASS="card"', 'CLASS', 'card'],
      ['data-Test="value"', 'data-Test', 'value'],
      ['ngClass="card"', 'ngClass', 'card'],
      ['class="card&#32;surface"', 'class', 'card surface'],
      ['title="A &amp; B"', 'title', 'A & B'],
      ['title="&quot;Hello&quot;"', 'title', '"Hello"'],
      ['data-bind-title="label"', 'data-bind-title', 'label'],
      ['data-[title]="label"', 'data-[title]', 'label'],
      ['animate.enter="fade"', 'animate.enter', 'fade'],
    ])('normalizes %s', (markup, name, value) => {
      const result = normalize(`<div ${markup}></div>`)

      expect(result.attributes).toHaveLength(1)
      expect(result.attributes[0]).toMatchObject({ name, value })
      expect(result.dynamicAttributes).toEqual([])
    })

    it.each([
      ['class="card"', 'class', 'card'],
      ["class='card'", 'class', 'card'],
      ['class=card', 'class', 'card'],
      ['class=""', 'class', ''],
      ['class="card&#32;surface"', 'class', 'card&#32;surface'],
      ['title = "Hello"', 'title', 'Hello'],
    ])('preserves authored locations for %s', (markup, name, value) => {
      const result = normalize(`<div ${markup}></div>`)
      const attribute = requireValue(result.attributes[0])

      expect(readLocation(result.document, requireValue(attribute.location))).toBe(markup)

      expect(readLocation(result.document, requireValue(attribute.nameLocation))).toBe(name)

      expect(readLocation(result.document, requireValue(attribute.valueLocation))).toBe(value)
    })

    it('does not invent a value location for valueless attributes', () => {
      const result = normalize('<input disabled>')
      const attribute = requireValue(result.attributes[0])

      expect(attribute).toMatchObject({
        name: 'disabled',
        value: '',
      })

      expect(attribute).not.toHaveProperty('valueLocation')

      expect(readLocation(result.document, requireValue(attribute.location))).toBe('disabled')
    })

    it('preserves an explicitly empty value location', () => {
      const result = normalize('<div class=""></div>')
      const attribute = requireValue(result.attributes[0])
      const location = requireValue(attribute.valueLocation)

      expect(location.range.start.offset).toBe(location.range.end.offset)

      expect(readLocation(result.document, location)).toBe('')
    })
  })

  describe('missing attribute name spans', () => {
    it('preserves static attributes without inventing a name location', () => {
      const result = normalize('<div class="card"></div>')
      const original = requireValue(result.resolutions[0]).attribute

      const attribute = new Attribute(
        original.name,
        original.value,
        original.sourceSpan,
        undefined,
        original.valueSpan,
        original.valueTokens,
        undefined,
      )

      const normalized = normalizeAttributes([{ status: 'static', attribute }], result.source)

      expect(normalized.attributes).toHaveLength(1)
      expect(normalized.dynamicAttributes).toEqual([])

      const entry = requireValue(normalized.attributes[0])

      expect(entry).toMatchObject({
        name: 'class',
        value: 'card',
      })

      expect(entry).not.toHaveProperty('nameLocation')

      expect(readLocation(result.document, requireValue(entry.location))).toBe('class="card"')

      expect(readLocation(result.document, requireValue(entry.valueLocation))).toBe('card')
    })

    it('omits dynamic attributes without an authored name span', () => {
      const result = normalize('<div [class]="classes"></div>')
      const original = requireValue(result.resolutions[0]).attribute

      const attribute = new Attribute(
        original.name,
        original.value,
        original.sourceSpan,
        undefined,
        original.valueSpan,
        original.valueTokens,
        undefined,
      )

      const normalized = normalizeAttributes(
        [
          {
            status: 'dynamic',
            attribute,
            kind: 'binding',
            correlation: { status: 'missing' },
          },
        ],
        result.source,
      )

      expect(normalized.attributes).toEqual([])
      expect(normalized.dynamicAttributes).toEqual([])
    })
  })

  describe('namespaces', () => {
    it.each([
      ['xlink:href="#icon"', 'href', 'xlink', 'http://www.w3.org/1999/xlink'],
      ['xml:lang="en"', 'lang', 'xml', 'http://www.w3.org/XML/1998/namespace'],
      [
        'xmlns:xlink="http://www.w3.org/1999/xlink"',
        'xlink',
        'xmlns',
        'http://www.w3.org/2000/xmlns/',
      ],
    ])('normalizes namespaced attribute %s', (markup, name, prefix, namespace) => {
      const result = normalize(`<svg ${markup}></svg>`)

      expect(result.attributes[0]).toMatchObject({
        name,
        prefix,
        namespace,
      })
    })

    it('normalizes the default namespace declaration', () => {
      const result = normalize('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

      expect(result.attributes[0]).toMatchObject({
        name: 'xmlns',
        namespace: 'http://www.w3.org/2000/xmlns/',
      })

      expect(result.attributes[0]).not.toHaveProperty('prefix')
    })

    it('does not invent namespace URIs for unknown prefixes', () => {
      const result = normalize('<div custom:attribute="value"></div>')

      expect(result.attributes[0]).toMatchObject({
        name: 'attribute',
        prefix: 'custom',
        value: 'value',
      })

      expect(result.attributes[0]).not.toHaveProperty('namespace')
    })

    it('preserves the complete authored namespaced name location', () => {
      const result = normalize('<svg xlink:href="#icon"></svg>')
      const attribute = requireValue(result.attributes[0])

      expect(readLocation(result.document, requireValue(attribute.nameLocation))).toBe('xlink:href')
    })
  })

  describe('dynamic attributes', () => {
    it.each([
      ['[title]="label"', 'title', 'label'],
      ['[Title]="label"', 'Title', 'label'],
      ['[class]="classes"', 'class', 'classes'],
      ['[attr.class]="classes"', 'attr.class', 'classes'],
      ['[attr.title]="label"', 'attr.title', 'label'],
      ['[attr.xlink:href]="url"', 'attr.xlink:href', 'url'],
      ['[style]="styles"', 'style', 'styles'],
      ['[style.color]="color"', 'style.color', 'color'],
      ['[style.width.px]="width"', 'style.width.px', 'width'],
      ['[ngClass]="classes"', 'ngClass', 'classes'],
      ['bind-title="label"', 'title', 'label'],
      ['bind-attr.title="label"', 'attr.title', 'label'],
      ['[(value)]="value"', 'value', 'value'],
      ['bindon-value="value"', 'value', 'value'],
      ['class="card {{ variant }}"', 'class', 'card {{ variant }}'],
      ['title="{{ label }}"', 'title', '{{ label }}'],
      ['[class]="  classes  "', 'class', '  classes  '],
      ['[class.active]=""', 'class.active', ''],
    ])('normalizes %s', (markup, name, expression) => {
      const result = normalize(`<div ${markup}></div>`)

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toHaveLength(1)

      expect(result.dynamicAttributes[0]).toMatchObject({
        kind: 'expression',
        name,
        expression,
      })
    })

    it.each([
      ['bind-title="label"', 'bind-title', 'label'],
      ['[(value)]="value"', '[(value)]', 'value'],
      ['bindon-value="value"', 'bindon-value', 'value'],
      ['class="{{ variant }}"', 'class', '{{ variant }}'],
      ['[class.active]=""', '[class.active]', ''],
    ])('preserves authored locations for %s', (markup, name, expression) => {
      const result = normalize(`<div ${markup}></div>`)
      const attribute = requireValue(result.dynamicAttributes[0])

      if (attribute.kind !== 'expression') {
        throw new Error('Expected an expression attribute')
      }

      expect(readLocation(result.document, attribute.location)).toBe(markup)
      expect(readLocation(result.document, attribute.nameLocation)).toBe(name)
      expect(readLocation(result.document, attribute.expressionLocation)).toBe(expression)
    })

    it.each([
      ['[class.active]="enabled"', 'active', 'enabled'],
      ['bind-class.active="enabled"', 'active', 'enabled'],
      ['[class.is-active]="enabled"', 'is-active', 'enabled'],
      ['[class.active]="true"', 'active', 'true'],
      ['[class.active]="false"', 'active', 'false'],
      ['[class.active]="  enabled  "', 'active', '  enabled  '],
    ])('normalizes individual class bindings for %s', (markup, name, expression) => {
      const result = normalize(`<div ${markup}></div>`)
      const attribute = requireValue(result.dynamicAttributes[0])

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toHaveLength(1)
      expect(attribute).toMatchObject({
        kind: 'class-toggle',
        name,
        expression,
      })

      if (attribute.kind !== 'class-toggle') {
        throw new Error('Expected a class toggle')
      }

      expect(readLocation(result.document, attribute.location)).toBe(markup)
      expect(readLocation(result.document, attribute.nameLocation)).toBe(name)
      expect(readLocation(result.document, attribute.expressionLocation)).toBe(expression)
    })

    it('retains unresolved individual class bindings as expressions', () => {
      const result = normalize('<div [class.active]="enabled"></div>')
      const resolution = requireValue(result.resolutions[0])

      const normalized = normalizeAttributes(
        [
          {
            status: 'dynamic',
            attribute: resolution.attribute,
            kind: 'binding',
            correlation: { status: 'missing' },
          },
        ],
        result.source,
      )

      expect(normalized.dynamicAttributes).toMatchObject([
        {
          kind: 'expression',
          name: 'class.active',
          expression: 'enabled',
        },
      ])
    })

    it('preserves entity escapes in authored expression text', () => {
      const result = normalize('<div [class]="&quot;card&#32;surface&quot;"></div>')

      expect(result.dynamicAttributes[0]).toMatchObject({
        name: 'class',
        expression: '&quot;card&#32;surface&quot;',
      })

      expect(result.resolutions[0]).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          expression: {
            source: '"card surface"',
          },
        },
      })
    })

    it('preserves entity-encoded interpolation delimiters', () => {
      const result = normalize('<div class="&#123;&#123; variant &#125;&#125;"></div>')

      expect(result.dynamicAttributes[0]).toMatchObject({
        name: 'class',
        expression: '&#123;&#123; variant &#125;&#125;',
      })
    })
  })

  describe('unresolved and excluded attributes', () => {
    it('preserves malformed binding expressions', () => {
      const result = normalize('<div [class]="("></div>')

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes[0]).toMatchObject({
        name: 'class',
        expression: '(',
      })
    })

    it('preserves incomplete interpolation', () => {
      const result = normalize('<div class="card {{ variant"></div>')

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes[0]).toMatchObject({
        name: 'class',
        expression: 'card {{ variant',
      })
    })

    it('does not repair incomplete bracket syntax', () => {
      const result = normalize('<div class]="classes"></div>')
      const resolution = requireValue(result.resolutions[0])

      const normalized = normalizeAttributes(
        [
          {
            status: 'dynamic',
            attribute: resolution.attribute,
            kind: 'binding',
            correlation: { status: 'missing' },
          },
        ],
        result.source,
      )

      expect(normalized.dynamicAttributes[0]).toMatchObject({
        name: 'class]',
        expression: 'classes',
      })
    })

    it('omits valueless dynamic attributes without losing internal evidence', () => {
      const result = normalize('<div [class.active]></div>')

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toEqual([])
      expect(result.resolutions[0]).toMatchObject({
        status: 'dynamic',
      })
    })

    it.each([
      '(click)="save()"',
      'on-click="save()"',
      '#field',
      'ref-field',
      'let-item',
      '*ngIf="visible"',
      '@fade',
      '[@fade]="state"',
      '[animate.enter]="animation"',
      'i18n',
      'i18n-title',
    ])('omits excluded attribute %s', (markup) => {
      const result = normalize(`<div ${markup}></div>`)

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toEqual([])
    })
  })

  describe('ordering and non-bindable context', () => {
    it('returns empty collections for empty input', () => {
      const result = normalize('<div></div>')

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toEqual([])
    })

    it('preserves authored order within each attribute collection', () => {
      const result = normalize(
        '<div id="main" [title]="label" class="card" (click)="save()" [class.active]="enabled" hidden></div>',
      )

      expect(result.attributes.map(({ name }) => name)).toEqual(['id', 'class', 'hidden'])

      expect(result.dynamicAttributes).toMatchObject([
        { name: 'title', expression: 'label' },
        { kind: 'class-toggle', name: 'active', expression: 'enabled' },
      ])
    })

    it('preserves duplicate static attributes', () => {
      const result = normalize('<div class="first" class="second"></div>')

      expect(result.attributes).toMatchObject([
        { name: 'class', value: 'first' },
        { name: 'class', value: 'second' },
      ])
    })

    it('preserves duplicate dynamic attributes', () => {
      const result = normalize('<div [class]="first" [class]="second"></div>')

      expect(result.dynamicAttributes).toMatchObject([
        { name: 'class', expression: 'first' },
        { name: 'class', expression: 'second' },
      ])
    })

    it('does not duplicate bindings introduced by structural transformation', () => {
      const result = normalize('<div *ngIf="visible" [class.active]="enabled"></div>')

      expect(result.attributes).toEqual([])
      expect(result.dynamicAttributes).toHaveLength(1)
    })

    it('preserves literal syntax in non-bindable context', () => {
      const result = normalize(
        '<div [title]="label" class="{{ variant }}" (click)="save()"></div>',
        true,
      )

      expect(result.dynamicAttributes).toEqual([])
      expect(result.attributes).toMatchObject([
        { name: '[title]', value: 'label' },
        { name: 'class', value: '{{ variant }}' },
        { name: '(click)', value: 'save()' },
      ])
    })
  })

  describe('inline template source mapping', () => {
    function normalizeInline(raw: string, value: string) {
      const prefix = 'const template = '
      const document: SourceDocument = {
        uri: 'file:///component.ts',
        languageId: 'typescript',
        content: `${prefix}'${raw}'`,
      }

      const location = createSourceLocationResolver(document)
      const start = prefix.length + 1
      const end = start + raw.length

      const mappedContent =
        raw === value ? undefined : requireValue(mapJavaScriptString(raw, value, 'string'))

      const source = createInlineTemplateSource(document, {
        value,
        location: location(start - 1, end + 1),
        contentLocation: location(start, end),
        component: location(0, document.content.length),
        ...(mappedContent !== undefined ? { mappedContent } : {}),
      })

      return {
        document,
        ...normalizeAttributes(resolveAttributes(source), source),
      }
    }

    it('maps contiguous static attribute locations into TypeScript', () => {
      const content = '<div class="card"></div>'
      const result = normalizeInline(content, content)
      const attribute = requireValue(result.attributes[0])

      expect(readLocation(result.document, requireValue(attribute.location))).toBe('class="card"')

      expect(readLocation(result.document, requireValue(attribute.nameLocation))).toBe('class')

      expect(readLocation(result.document, requireValue(attribute.valueLocation))).toBe('card')
    })

    it('maps decoded static attribute values to their original escapes', () => {
      const result = normalizeInline(
        String.raw`<div class="c\u0061rd"></div>`,
        '<div class="card"></div>',
      )

      const attribute = requireValue(result.attributes[0])

      expect(attribute.value).toBe('card')

      expect(readLocation(result.document, requireValue(attribute.valueLocation))).toBe(
        String.raw`c\u0061rd`,
      )
    })

    it('maps escaped expression text into the original TypeScript document', () => {
      const result = normalizeInline(
        String.raw`<div [class]="\'card\'"></div>`,
        `<div [class]="'card'"></div>`,
      )

      const attribute = requireValue(result.dynamicAttributes[0])

      if (attribute.kind !== 'expression') {
        throw new Error('Expected an expression attribute')
      }

      expect(attribute.name).toBe('class')
      expect(attribute.expression).toBe("'card'")

      expect(readLocation(result.document, attribute.expressionLocation)).toBe(String.raw`\'card\'`)

      expect(readLocation(result.document, attribute.nameLocation)).toBe('[class]')

      expect(readLocation(result.document, attribute.location)).toBe(String.raw`[class]="\'card\'"`)
    })

    it('maps escaped class toggle names into the original TypeScript document', () => {
      const result = normalizeInline(
        String.raw`<div [class.\u0061ctive]="enabled"></div>`,
        '<div [class.active]="enabled"></div>',
      )

      const attribute = requireValue(result.dynamicAttributes[0])

      if (attribute.kind !== 'class-toggle') {
        throw new Error('Expected a class toggle')
      }

      expect(attribute.name).toBe('active')
      expect(attribute.expression).toBe('enabled')
      expect(readLocation(result.document, attribute.nameLocation)).toBe(String.raw`\u0061ctive`)
    })

    it('maps escaped attribute names into the original TypeScript document', () => {
      const result = normalizeInline(
        String.raw`<div [cl\u0061ss]="classes"></div>`,
        '<div [class]="classes"></div>',
      )

      const attribute = requireValue(result.dynamicAttributes[0])

      if (attribute.kind !== 'expression') {
        throw new Error('Expected an expression attribute')
      }

      expect(attribute.name).toBe('class')

      expect(readLocation(result.document, attribute.nameLocation)).toBe(String.raw`[cl\u0061ss]`)
    })
  })
})

describe('Class toggle truthiness evidence', () => {
  it.each([
    ['true', 'truthy'],
    ['false', 'falsy'],
    ['null', 'falsy'],
    ['0', 'falsy'],
    ['1', 'truthy'],
    ['(true)', 'truthy'],
    ['enabled', 'unknown'],
  ])('preserves truthiness for %s', (expression, truthiness) => {
    const result = normalize(`<div [class.active]="${expression}"></div>`)

    expect(result.dynamicAttributes).toMatchObject([
      {
        kind: 'class-toggle',
        name: 'active',
        expression,
        truthiness,
      },
    ])
  })
})
