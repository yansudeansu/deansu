import { Attribute } from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { createBindingIndex } from '../src/binding-index.js'
import { discoverMarkup } from '../src/markup.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { extractStaticClasses } from '../src/static-class.js'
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

function readLocation(document: SourceDocument, location: SourceLocation) {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

function discover(source: AngularTemplateSource, component?: SourceLocation) {
  const parsed = parseAngularTemplate(source)
  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const index = createBindingIndex(transformed.nodes)
  const markup = discoverMarkup(authored.rootNodes, source, index, component)
  const resolutions = markup.evidence.flatMap((entry) => entry.resolutions)
  const results = resolutions.map((resolution) =>
    extractStaticClasses(resolution, source, component),
  )

  return {
    resolutions,
    classReferences: results.flatMap((result) => result.classReferences),
    diagnostics: results.flatMap((result) => result.diagnostics),
  }
}

function external(content: string, component?: SourceLocation) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)

  return {
    document,
    source,
    ...discover(source, component),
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

  const template = requireValue(analysis.inlineTemplate)
  const source = createInlineTemplateSource(document, template)
  const component = analysis.declaration.location

  return {
    document,
    component,
    ...discover(source, component),
  }
}

describe('extractStaticClasses', () => {
  describe('static class values', () => {
    it.each([
      ['card', ['card']],
      ['card surface', ['card', 'surface']],
      [' card ', ['card']],
      ['card card', ['card', 'card']],
      ['Card CARD card', ['Card', 'CARD', 'card']],
      ['card\tactive', ['card', 'active']],
      ['card\nactive', ['card', 'active']],
      ['card\r\nactive', ['card', 'active']],
      ['card\factive', ['card', 'active']],
      ['hover:bg-blue-500', ['hover:bg-blue-500']],
      ['w-[calc(100%-1rem)]', ['w-[calc(100%-1rem)]']],
      ['räksmörgås blå', ['räksmörgås', 'blå']],
      ['日本語 中文', ['日本語', '中文']],
      ['😀 🚀', ['😀', '🚀']],
      ['card\u00a0active', ['card\u00a0active']],
    ] as const)('extracts static classes from %j', (value, names) => {
      const result = external(`<div class="${value}"></div>`)

      expect(result.classReferences).toEqual(
        names.map((name) =>
          expect.objectContaining({
            kind: 'static',
            name,
          }),
        ),
      )

      expect(result.diagnostics).toEqual([])
    })

    it('supports unquoted class values', () => {
      const result = external('<div class=card></div>')

      expect(result.classReferences).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(11, 15),
        },
      ])

      expect(result.diagnostics).toEqual([])
    })

    it.each(['class', 'class=""', 'class=" "', 'class="\t\n\f\r "', 'class="&#32;"'])(
      'ignores empty class attributes: %s',
      (attribute) => {
        const result = external(`<div ${attribute}></div>`)

        expect(result.classReferences).toEqual([])
        expect(result.diagnostics).toEqual([])
      },
    )
  })

  describe('attribute filtering', () => {
    it.each([
      'id="card"',
      'title="card"',
      'data-class="card"',
      'className="card"',
      'CLASS="card"',
      'Class="card"',
      'ngClass="card"',
      '[class]="classes"',
      '[class.active]="enabled"',
      '[attr.class]="classes"',
      '[ngClass]="classes"',
      'bind-class="classes"',
      'class="card {{ variant }}"',
      'class="{{ variant }}"',
      'class="card {{ variant"',
      '(click)="card()"',
      '#card',
      '*ngIf="card"',
      'i18n-class',
    ])('does not extract static classes from %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([])
    })

    it('extracts classes alongside unrelated attributes', () => {
      const result = external('<div id="main" class="card" [title]="label"></div>')

      expect(result.classReferences).toEqual([
        expect.objectContaining({
          kind: 'static',
          name: 'card',
        }),
      ])

      expect(result.diagnostics).toEqual([])
    })

    it('preserves authored element and token order', () => {
      const result = external(
        '<div class="outer card"><span class="inner"></span></div><p class="last"></p>',
      )

      expect(result.classReferences).toEqual(
        ['outer', 'card', 'inner', 'last'].map((name) =>
          expect.objectContaining({ kind: 'static', name }),
        ),
      )
    })

    it('extracts classes inside control-flow blocks', () => {
      const result = external(
        '@if (visible) { <div class="card"></div> } @else { <p class="empty"></p> }',
      )

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'card' }),
        expect.objectContaining({ kind: 'static', name: 'empty' }),
      ])
    })

    it('does not duplicate classes on structural directive hosts', () => {
      const result = external('<div *ngIf="visible" class="card"></div>')

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'card' }),
      ])
    })
  })

  describe('non-bindable context', () => {
    it('extracts literal interpolation tokens in non-bindable descendants', () => {
      const result = external('<div ngNonBindable><span class="card {{ variant }}"></span></div>')

      expect(result.classReferences).toEqual(
        ['card', '{{', 'variant', '}}'].map((name) =>
          expect.objectContaining({ kind: 'static', name }),
        ),
      )

      expect(result.diagnostics).toEqual([])
    })

    it('does not treat literal binding names as class attributes', () => {
      const result = external(
        '<div ngNonBindable><span [class]="card" [class.active]="true"></span></div>',
      )

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([])
    })

    it('preserves static classes on the non-bindable host', () => {
      const result = external('<div ngNonBindable class="host"><span class="child"></span></div>')

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'host' }),
        expect.objectContaining({ kind: 'static', name: 'child' }),
      ])
    })

    it('does not disable interpolation on the host or its siblings', () => {
      const result = external(
        '<div ngNonBindable class="{{ host }}"><span class="child"></span></div><p class="{{ sibling }}"></p>',
      )

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'child' }),
      ])
    })
  })

  describe('source locations', () => {
    it('locates individual tokens without surrounding whitespace', () => {
      const result = external('<div class="  card active  "></div>')

      expect(result.classReferences).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(14, 18),
        },
        {
          kind: 'static',
          name: 'active',
          location: result.source.location(19, 25),
        },
      ])
    })

    it('retains separate locations for duplicate tokens', () => {
      const result = external('<div class="card card"></div>')

      expect(result.classReferences).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(12, 16),
        },
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(17, 21),
        },
      ])
    })

    it.each([
      ['c&#97;rd', 'card'],
      ['card&amp;surface', 'card&surface'],
      ['&#x1F3A8;card', '🎨card'],
      ['&NotEqualTilde;', '≂̸'],
    ])('maps authored token %j to %j', (raw, name) => {
      const result = external(`<div class="${raw}"></div>`)

      expect(result.classReferences).toEqual([
        {
          kind: 'static',
          name,
          location: result.source.location(12, 12 + raw.length),
        },
      ])

      expect(result.diagnostics).toEqual([])
    })

    it('maps tokens separated by decoded whitespace', () => {
      const result = external('<div class="card&#32;surface"></div>')

      expect(result.classReferences).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(12, 16),
        },
        {
          kind: 'static',
          name: 'surface',
          location: result.source.location(21, 28),
        },
      ])
    })

    it('preserves multiline source positions', () => {
      const result = external('<div class="card\r\nsurface"></div>')
      const reference = requireValue(result.classReferences[1])

      expect(reference.location.range).toEqual({
        start: { offset: 18, line: 1, column: 0 },
        end: { offset: 25, line: 1, column: 7 },
      })
    })
  })

  describe('component ownership', () => {
    it('preserves external template component ownership', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)

      const result = external('<div class="card surface"></div>', component)

      expect(result.classReferences).toHaveLength(2)

      for (const reference of result.classReferences) {
        expect(reference.component).toEqual(component)
        expect(reference.location.uri).toBe(result.document.uri)
      }
    })

    it('omits ownership when unavailable', () => {
      const result = external('<div class="card"></div>')

      expect(result.classReferences).toHaveLength(1)
      expect(result.classReferences[0]).not.toHaveProperty('component')
    })
  })

  describe('inline templates', () => {
    it('maps contiguous class tokens to the TypeScript document', () => {
      const result = inline('`<div class="card surface"></div>`')

      expect(result.classReferences).toHaveLength(2)

      expect(
        result.classReferences.map((reference) =>
          readLocation(result.document, reference.location),
        ),
      ).toEqual(['card', 'surface'])

      for (const reference of result.classReferences) {
        expect(reference.component).toEqual(result.component)
      }

      expect(result.diagnostics).toEqual([])
    })

    it('composes TypeScript escapes and HTML entity mappings', () => {
      const result = inline(String.raw`'<div class="c\u0061rd&#32;surface"></div>'`)

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'card' }),
        expect.objectContaining({ kind: 'static', name: 'surface' }),
      ])

      expect(
        result.classReferences.map((reference) =>
          readLocation(result.document, reference.location),
        ),
      ).toEqual([String.raw`c\u0061rd`, 'surface'])

      expect(result.diagnostics).toEqual([])
    })

    it('maps class tokens across removed line continuations', () => {
      const result = inline('\'<div class="ca\\' + '\n' + 'rd"></div>\'')

      expect(result.classReferences).toHaveLength(1)

      const reference = requireValue(result.classReferences[0])

      expect(reference).toMatchObject({
        kind: 'static',
        name: 'card',
      })

      expect(readLocation(result.document, reference.location)).toBe('ca\\' + '\n' + 'rd')
    })
  })

  describe('unreliable source mapping', () => {
    it('reports a nonempty class value without an authored value span', () => {
      const result = external('<div class="card"></div>')
      const original = requireValue(result.resolutions[0]).attribute

      const attribute = new Attribute(
        original.name,
        original.value,
        original.sourceSpan,
        original.keySpan,
        undefined,
        undefined,
        undefined,
      )

      expect(extractStaticClasses({ status: 'static', attribute }, result.source)).toEqual({
        classReferences: [],
        diagnostics: [
          {
            code: 'angular-class-source-missing',
            severity: 'warning',
            message: 'Unable to locate the original class attribute value',
            source: 'angular',
            location: result.source.location(
              original.sourceSpan.start.offset,
              original.sourceSpan.end.offset,
            ),
          },
        ],
      })
    })

    it.each(['card&#32;surface\0', 'card&#32;surface&amp', 'card&#0;surface', 'card&#128;surface'])(
      'reports an unreliable decoded value: %j',
      (value) => {
        const result = external(`<div class="${value}"></div>`)

        expect(result.classReferences).toEqual([])

        expect(result.diagnostics).toEqual([
          {
            code: 'angular-class-source-mismatch',
            severity: 'warning',
            message: 'Unable to map the normalized class value to its original source',
            source: 'angular',
            location: result.source.location(12, 12 + value.length),
          },
        ])
      },
    )

    it('maps inline mismatch diagnostics to the TypeScript document', () => {
      const result = inline(String.raw`'<div class="card&#32;surface\0"></div>'`)

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)

      const diagnostic = requireValue(result.diagnostics[0])

      expect(diagnostic.code).toBe('angular-class-source-mismatch')

      expect(readLocation(result.document, requireValue(diagnostic.location))).toBe(
        String.raw`card&#32;surface\0`,
      )
    })
  })
})
