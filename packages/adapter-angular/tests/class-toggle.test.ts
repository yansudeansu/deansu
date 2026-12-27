import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createBindingIndex } from '../src/binding-index.js'
import { extractClassToggle } from '../src/class-toggle.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { discoverMarkup } from '../src/markup.js'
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

function discover(source: AngularTemplateSource, component?: SourceLocation) {
  const parsed = parseAngularTemplate(source)
  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const index = createBindingIndex(transformed.nodes)
  const markup = discoverMarkup(authored.rootNodes, source, index, component)
  const resolutions = markup.evidence.flatMap((entry) => entry.resolutions)

  return {
    resolutions,
    diagnostics: parsed.diagnostics,
    classReferences: resolutions.flatMap((resolution) =>
      extractClassToggle(resolution, source, component),
    ),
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

  const source = createInlineTemplateSource(document, requireValue(analysis.inlineTemplate))
  const component = analysis.declaration.location

  return {
    document,
    component,
    ...discover(source, component),
  }
}

describe('extractClassToggle', () => {
  describe('static class references', () => {
    it.each(['true', '1', '42', '0.5', "'active'", "'false'", "'0'", "' '", '(true)', '((true))'])(
      'extracts a static class for %j',
      (expression) => {
        const result = external(`<div [class.active]="${expression}"></div>`)

        expect(result.classReferences).toEqual([
          {
            kind: 'static',
            name: 'active',
            location: result.source.location(12, 18),
          },
        ])

        expect(result.diagnostics).toEqual([])
      },
    )
  })

  describe('falsy conditions', () => {
    it.each(['false', '0', '0.0', "''", 'null', 'undefined', '(false)', '((0))'])(
      'omits the class for %j',
      (expression) => {
        const result = external(`<div [class.active]="${expression}"></div>`)

        expect(result.classReferences).toEqual([])
        expect(result.diagnostics).toEqual([])
      },
    )
  })

  describe('possible class references', () => {
    it.each([
      'enabled',
      'state.active',
      'isActive()',
      'enabled &amp;&amp; ready',
      'enabled || ready',
      'enabled ? true : false',
      'true === true',
      '!true',
      '!false',
      '-1',
      '[]',
      '{}',
      'value | async',
      '(enabled)',
      '((enabled))',
    ])('preserves a possible class for %j', (expression) => {
      const result = external(`<div [class.active]="${expression}"></div>`)

      expect(result.classReferences).toEqual([
        {
          kind: 'possible',
          name: 'active',
          location: result.source.location(12, 18),
        },
      ])

      expect(result.diagnostics).toEqual([])
    })
  })

  describe('longhand bindings', () => {
    it.each([
      ['true', 'static'],
      ['1', 'static'],
      ['enabled', 'possible'],
      ['!false', 'possible'],
    ] as const)('extracts a %s condition as %s', (expression, kind) => {
      const result = external(`<div bind-class.selected="${expression}"></div>`)

      expect(result.classReferences).toEqual([
        {
          kind,
          name: 'selected',
          location: result.source.location(16, 24),
        },
      ])

      expect(result.diagnostics).toEqual([])
    })

    it('omits a falsy longhand binding', () => {
      const result = external('<div bind-class.selected="false"></div>')

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([])
    })
  })

  describe('unresolved individual bindings', () => {
    it.each([
      '[class.active]',
      '[class.active]=""',
      '[class.active]=" "',
      '[class.active]="&#32;"',
      'bind-class.active',
      'bind-class.active=""',
      '[class.]="enabled"',
      '[class.foo bar]="enabled"',
      '[class.]="false"',
    ])('preserves the complete attribute for %j', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(result.classReferences).toEqual([
        {
          kind: 'unresolved',
          expression: attribute,
          location: result.source.location(5, 5 + attribute.length),
        },
      ])
    })
  })

  describe('attribute filtering', () => {
    it.each([
      'class="active"',
      'id="active"',
      'ngClass="active"',
      '[class]="classes"',
      '[attr.class]="classes"',
      '[ngClass]="classes"',
      '[style.active]="enabled"',
      '[title]="label"',
      '[(class)]="classes"',
      '[(ngClass)]="classes"',
      'class="{{ classes }}"',
      '(click)="activate()"',
      '#active',
      '*ngIf="enabled"',
    ])('ignores unrelated attributes: %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(result.classReferences).toEqual([])
    })

    it('does not interpret bindings in non-bindable descendants', () => {
      const result = external('<div ngNonBindable><span [class.active]="true"></span></div>')

      expect(result.classReferences).toEqual([])
    })

    it('preserves bindings on the non-bindable host', () => {
      const result = external(
        '<div ngNonBindable [class.active]="true"><span [class.hidden]="true"></span></div>',
      )

      expect(result.classReferences).toEqual([
        expect.objectContaining({
          kind: 'static',
          name: 'active',
        }),
      ])
    })
  })

  describe('correlation failures', () => {
    it('leaves malformed bindings to the class binding dispatcher', () => {
      const result = external('<div [class.active]="enabled +"></div>')

      expect(result.diagnostics).not.toEqual([])
      expect(result.classReferences).toEqual([])
      expect(result.resolutions[0]).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'unresolved',
          reason: 'malformed-expression',
        },
      })
    })

    it('does not extract a binding without a correlated expression', () => {
      const result = external('<div [class.active]="enabled"></div>')
      const resolution = requireValue(result.resolutions[0])

      expect(
        extractClassToggle(
          {
            status: 'dynamic',
            attribute: resolution.attribute,
            kind: 'binding',
            correlation: { status: 'missing' },
          },
          result.source,
        ),
      ).toEqual([])
    })
  })

  describe('source locations and ordering', () => {
    it.each(['card-active', 'hover:bg-red-500', 'foo.bar', 'räksmörgås', '日本語', '🎨'])(
      'preserves the exact authored name %j',
      (name) => {
        const result = external(`<div [class.${name}]="enabled"></div>`)

        expect(result.classReferences).toEqual([
          {
            kind: 'possible',
            name,
            location: result.source.location(12, 12 + name.length),
          },
        ])
      },
    )

    it('preserves independent references in authored order', () => {
      const result = external(
        '<div [class.active]="true" [class.hidden]="false" [class.selected]="enabled"></div>',
      )

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'active' }),
        expect.objectContaining({ kind: 'possible', name: 'selected' }),
      ])
    })

    it('preserves repeated class names at distinct locations', () => {
      const result = external('<div [class.active]="true"></div><p [class.active]="enabled"></p>')

      expect(result.classReferences).toHaveLength(2)

      const first = requireValue(result.classReferences[0])
      const second = requireValue(result.classReferences[1])

      expect(first).toMatchObject({ kind: 'static', name: 'active' })
      expect(second).toMatchObject({ kind: 'possible', name: 'active' })
      expect(first.location).not.toEqual(second.location)
      expect(readLocation(result.document, first.location)).toBe('active')
      expect(readLocation(result.document, second.location)).toBe('active')
    })

    it('preserves multiline source positions', () => {
      const result = external('<div\n  [class.active]="enabled"></div>')
      const reference = requireValue(result.classReferences[0])

      expect(reference.location.range).toEqual({
        start: { offset: 14, line: 1, column: 9 },
        end: { offset: 20, line: 1, column: 15 },
      })
    })

    it('does not duplicate bindings on structural directive hosts', () => {
      const result = external('<div *ngIf="visible" [class.active]="enabled"></div>')

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'possible', name: 'active' }),
      ])
    })

    it('extracts bindings inside control-flow blocks', () => {
      const result = external('@if (visible) { <div [class.active]="true"></div> }')

      expect(result.classReferences).toEqual([
        expect.objectContaining({ kind: 'static', name: 'active' }),
      ])
    })
  })

  describe('component ownership', () => {
    it('preserves ownership for static, possible and unresolved references', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)
      const result = external(
        '<div [class.active]="true" [class.selected]="enabled" [class.empty]=""></div>',
        component,
      )

      expect(result.classReferences.map(({ kind }) => kind)).toEqual([
        'static',
        'possible',
        'unresolved',
      ])

      for (const reference of result.classReferences) {
        expect(reference.component).toEqual(component)
        expect(reference.location.uri).toBe(result.document.uri)
      }
    })

    it('omits ownership when unavailable', () => {
      const result = external('<div [class.active]="enabled"></div>')

      expect(result.classReferences).toHaveLength(1)
      expect(result.classReferences[0]).not.toHaveProperty('component')
    })
  })

  describe('inline templates', () => {
    it('maps static class references to the TypeScript document', () => {
      const result = inline('`<div [class.active]="true"></div>`')
      const reference = requireValue(result.classReferences[0])

      expect(reference).toMatchObject({
        kind: 'static',
        name: 'active',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe('active')
    })

    it('maps escaped class names to their original source ranges', () => {
      const result = inline(String.raw`'<div [class.c\u0061rd]="enabled"></div>'`)
      const reference = requireValue(result.classReferences[0])

      expect(reference).toMatchObject({
        kind: 'possible',
        name: 'card',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe(String.raw`c\u0061rd`)
    })

    it('maps class names across removed line continuations', () => {
      const result = inline("'<div [class.ca\\" + '\n' + 'rd]="true"></div>\'')
      const reference = requireValue(result.classReferences[0])

      expect(reference).toMatchObject({
        kind: 'static',
        name: 'card',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe('ca\\' + '\n' + 'rd')
    })

    it('maps unresolved bindings to their original attribute ranges', () => {
      const result = inline(String.raw`'<div [class.c\u0061rd]=""></div>'`)
      const reference = requireValue(result.classReferences[0])

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: '[class.card]=""',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe(
        String.raw`[class.c\u0061rd]=""`,
      )
    })
  })
})
