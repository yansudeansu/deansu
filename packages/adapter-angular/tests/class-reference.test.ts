import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createBindingIndex } from '../src/binding-index.js'
import { extractClassReferences } from '../src/class-reference.js'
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

  const results = resolutions.map((resolution) =>
    extractClassReferences(resolution, source, component),
  )

  return {
    resolutions,
    diagnostics: [...parsed.diagnostics, ...results.flatMap((result) => result.diagnostics)],
    classReferences: results.flatMap((result) => result.classReferences),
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
    source,
    component,
    ...discover(source, component),
  }
}

type ExpectedReference = readonly [
  kind: 'static' | 'possible' | 'unresolved',
  value: string,
  authored: string,
]

function expectReferences(
  result: ReturnType<typeof external>,
  expected: readonly ExpectedReference[],
  component?: SourceLocation,
): void {
  expect(result.classReferences).toHaveLength(expected.length)

  let previousEnd = 0

  for (const [index, [kind, value, authored]] of expected.entries()) {
    const reference = requireValue(result.classReferences[index])

    expect(reference.kind).toBe(kind)

    if (reference.kind === 'unresolved') {
      expect(reference.expression).toBe(value)
    } else {
      expect(reference.name).toBe(value)
    }

    expect(readLocation(result.document, reference.location)).toBe(authored)
    expect(reference.location.range.start.offset).toBeGreaterThanOrEqual(previousEnd)

    previousEnd = reference.location.range.end.offset

    if (component === undefined) {
      expect(reference).not.toHaveProperty('component')
    } else {
      expect(reference.component).toEqual(component)
    }
  }
}

describe('extractClassReferences', () => {
  describe('static attributes', () => {
    it('extracts static class tokens', () => {
      const result = external('<div class="card surface"></div>')

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [
        ['static', 'card', 'card'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('ignores empty static class attributes', () => {
      const result = external('<div class="  "></div>')

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [])
    })

    it('preserves static class mapping diagnostics', () => {
      const result = external('<div class="card"></div>')
      const resolution = requireValue(result.resolutions[0])

      const source: AngularTemplateSource = {
        ...result.source,
        read() {
          return 'mismatch'
        },
      }

      const extracted = extractClassReferences(resolution, source)

      expect(extracted.classReferences).toEqual([])
      expect(extracted.diagnostics).toHaveLength(1)
      expect(extracted.diagnostics[0]?.code).toBe('angular-class-source-mismatch')
    })
  })

  describe('supported bindings', () => {
    it.each([
      '[class]',
      '[ngClass]',
      '[attr.class]',
      'bind-class',
      'bind-ngClass',
      'bind-attr.class',
    ])('extracts whole-class bindings from %s', (target) => {
      const result = external(`<div ${target}="'card'"></div>`)

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [['static', 'card', 'card']])
    })

    it.each(['[class.active]', 'bind-class.active'])(
      'extracts individual class bindings from %s',
      (target) => {
        const result = external(`<div ${target}="enabled"></div>`)

        expect(result.diagnostics).toEqual([])
        expectReferences(result, [['possible', 'active', 'active']])
      },
    )

    it.each(['class', 'ngClass', 'attr.class'])('extracts interpolation from %s', (target) => {
      const result = external(`<div ${target}="card {{ variant }} surface"></div>`)

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })
  })

  describe('legitimate empty extraction results', () => {
    it.each([
      '[class.active]="false"',
      '[class.active]="null"',
      'bind-class.active="0"',
      '[class]="\'\'"',
      '[ngClass]="[]"',
      '[ngClass]="{}"',
      '[ngClass]="{ active: false }"',
      '[attr.class]="\' \'"',
      'class="{{ \'\' }}"',
    ])('does not introduce unresolved evidence for %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [])
    })
  })

  describe('unsupported bindings', () => {
    it.each([
      '[(class)]',
      '[(ngClass)]',
      '[(attr.class)]',
      '[(class.active)]',
      'bindon-class',
      'bindon-ngClass',
      'bindon-attr.class',
      'bindon-class.active',
    ])('preserves %s exactly once', (target) => {
      const attribute = `${target}="value"`
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })
  })

  describe('unresolved bindings', () => {
    it.each(['[class]', '[ngClass]', '[attr.class]'])(
      'preserves malformed expressions from %s',
      (target) => {
        const result = external(`<div ${target}="value +"></div>`)

        expect(result.diagnostics.length).toBeGreaterThan(0)
        expectReferences(result, [['unresolved', 'value +', 'value +']])
      },
    )

    it('preserves malformed individual bindings exactly once', () => {
      const attribute = '[class.active]="enabled +"'
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })

    it('preserves incomplete interpolation', () => {
      const value = 'card {{ variant'
      const result = external(`<div class="${value}"></div>`)

      expectReferences(result, [['unresolved', value, value]])
    })

    it('preserves unsupported expressions from supported bindings', () => {
      const result = external('<div [class]="getClasses()"></div>')

      expectReferences(result, [['unresolved', 'getClasses()', 'getClasses()']])
    })

    it('preserves empty bindings exactly once', () => {
      const attribute = '[class]=""'
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })
  })

  describe('target consistency', () => {
    it.each([
      ['[class]', '[ngClass]'],
      ['[ngClass]', '[class]'],
      ['[attr.class]', '[class]'],
      ['[class.active]', '[class]'],
      ['[class]', '[class.active]'],
      ['[class]', '[id]'],
    ])('rejects correlation between %s and %s', (target, other) => {
      const attribute = `${target}="value"`
      const result = external(`<div ${attribute}></div>`)
      const unrelated = external(`<div ${other}="value"></div>`)

      const resolution = requireValue(result.resolutions[0])
      const otherResolution = requireValue(unrelated.resolutions[0])

      if (
        resolution.status !== 'dynamic' ||
        otherResolution.status !== 'dynamic' ||
        otherResolution.correlation.status !== 'resolved'
      ) {
        throw new Error('Expected dynamic binding evidence')
      }

      const extracted = extractClassReferences(
        {
          ...resolution,
          correlation: otherResolution.correlation,
        },
        result.source,
      )

      const expected = target === '[class.active]' ? attribute : 'value'

      expect(extracted.diagnostics).toEqual([])
      expectReferences({ ...result, classReferences: [...extracted.classReferences] }, [
        ['unresolved', expected, expected],
      ])
    })

    it('does not infer class evidence from an unrelated authored target', () => {
      const result = external('<div [id]="value"></div>')
      const unrelated = external('<div [class]="value"></div>')

      const resolution = requireValue(result.resolutions[0])
      const otherResolution = requireValue(unrelated.resolutions[0])

      if (resolution.status !== 'dynamic' || otherResolution.status !== 'dynamic') {
        throw new Error('Expected dynamic binding evidence')
      }

      expect(
        extractClassReferences(
          {
            ...resolution,
            correlation: otherResolution.correlation,
          },
          result.source,
        ),
      ).toEqual({
        classReferences: [],
        diagnostics: [],
      })
    })
  })

  describe('unrelated and excluded attributes', () => {
    it.each([
      'id="card"',
      'ngClass="card"',
      'attr.class="card"',
      '[id]="value"',
      '[className]="value"',
      '[style.class]="value"',
      '[(value)]="value"',
      '(click)="activate()"',
      '#class',
      'i18n-class',
      'title="{{ variant }}"',
    ])('ignores %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [])
    })
  })

  describe('combined extraction', () => {
    it('preserves authored order across extraction paths', () => {
      const result = external(
        '<div class="card" [class.active]="enabled" ' +
          '[ngClass]="\'surface\'" [(class)]="classes" ' +
          '[class.hidden]="false"></div>',
      )

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['static', 'surface', 'surface'],
        ['unresolved', '[(class)]="classes"', '[(class)]="classes"'],
      ])
    })

    it('preserves duplicate authored class references', () => {
      const result = external('<div class="card card" [class.card]="true"></div>')

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
      ])
    })

    it('does not duplicate structural directive host references', () => {
      const result = external(
        '<div *ngIf="visible" class="card" ' +
          '[class.active]="enabled" [ngClass]="value +"></div>',
      )

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['unresolved', 'value +', 'value +'],
      ])
    })

    it('respects non-bindable descendants', () => {
      const result = external(
        '<section ngNonBindable>' +
          '<div class="card" [class.active]="enabled" ' +
          '[(class)]="classes"></div></section>',
      )

      expectReferences(result, [['static', 'card', 'card']])
    })

    it('extracts references inside control-flow blocks', () => {
      const result = external(
        '@if (visible) { <div class="card" ' + '[class.active]="enabled"></div> }',
      )

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
      ])
    })
  })

  describe('source mapping and ownership', () => {
    it('preserves inline source locations across extraction paths', () => {
      const result = inline(
        String.raw`'<div class="c\u0061rd" [class.\u0061ctive]="enabled" [ngClass]="v\u0061riant +" [(class)]="classes"></div>'`,
      )

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\u0061rd`],
          ['possible', 'active', String.raw`\u0061ctive`],
          ['unresolved', 'variant +', String.raw`v\u0061riant +`],
          ['unresolved', '[(class)]="classes"', '[(class)]="classes"'],
        ],
        result.component,
      )
    })

    it('preserves external component ownership across extraction paths', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)

      const result = external(
        '<div class="card" [class.active]="enabled" ' +
          '[ngClass]="\'surface\'" [(class)]="classes"></div>',
        component,
      )

      expectReferences(
        result,
        [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
          ['static', 'surface', 'surface'],
          ['unresolved', '[(class)]="classes"', '[(class)]="classes"'],
        ],
        component,
      )
    })
  })
})
