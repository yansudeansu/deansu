import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createBindingIndex } from '../src/binding-index.js'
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

import type { AngularAttributeResolution } from '../src/attribute-resolution.js'
import type { BindingCorrelationResult } from '../src/binding-correlation.js'
import { extractUnresolvedClassBinding } from '../src/unresolved-class-binding.js'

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
      extractUnresolvedClassBinding(resolution, source, component),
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

function requireDynamic(
  resolution: AngularAttributeResolution,
): Extract<AngularAttributeResolution, { status: 'dynamic' }> {
  if (resolution.status !== 'dynamic') {
    throw new Error('Expected a dynamic attribute resolution')
  }

  return resolution
}

describe('extractUnresolvedClassBinding', () => {
  describe('malformed whole-class expressions', () => {
    it.each([
      '[class]',
      '[ngClass]',
      '[attr.class]',
      'bind-class',
      'bind-ngClass',
      'bind-attr.class',
    ])('preserves malformed expressions on %s', (target) => {
      const result = external(`<div ${target}="enabled +"></div>`)

      expect(result.diagnostics.length).toBeGreaterThan(0)
      expectReferences(result, [['unresolved', 'enabled +', 'enabled +']])
    })
  })

  describe('malformed individual class bindings', () => {
    it.each([
      '[class.active]',
      'bind-class.active',
      '[class.card-primary]',
      'bind-class.card-primary',
    ])('preserves the complete attribute for %s', (target) => {
      const attribute = `${target}="enabled +"`
      const result = external(`<div ${attribute}></div>`)

      expect(result.diagnostics.length).toBeGreaterThan(0)
      expectReferences(result, [['unresolved', attribute, attribute]])
    })
  })

  describe('unsupported two-way bindings', () => {
    it.each([
      '[(class)]',
      '[(ngClass)]',
      '[(attr.class)]',
      '[(class.active)]',
      'bindon-class',
      'bindon-ngClass',
      'bindon-attr.class',
      'bindon-class.active',
    ])('preserves the complete attribute for %s', (target) => {
      const attribute = `${target}="value"`
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })
  })

  describe('incomplete and malformed interpolation', () => {
    describe.each(['class', 'ngClass', 'attr.class'])('interpolation target %s', (target) => {
      it.each(['card {{ variant', 'card {{ }}', 'card {{ variant + }}'])(
        'preserves %j as unresolved',
        (value) => {
          const result = external(`<div ${target}="${value}"></div>`)

          expectReferences(result, [['unresolved', value, value]])
        },
      )
    })
  })

  describe('unavailable correlation evidence', () => {
    const correlations: readonly BindingCorrelationResult[] = [
      { status: 'missing' },
      { status: 'unresolved', reason: 'ambiguous-candidates' },
      { status: 'unresolved', reason: 'unsupported-expression' },
      { status: 'unresolved', reason: 'malformed-expression' },
      { status: 'unresolved', reason: 'expression-source-mismatch' },
    ]

    describe.each([
      '[class]',
      '[ngClass]',
      '[attr.class]',
      'bind-class',
      'bind-ngClass',
      'bind-attr.class',
    ])('whole-class target %s', (target) => {
      it.each(correlations)('preserves evidence for %j', (correlation) => {
        const result = external(`<div ${target}="classes"></div>`)
        const resolution = requireDynamic(requireValue(result.resolutions[0]))

        const references = extractUnresolvedClassBinding(
          { ...resolution, correlation },
          result.source,
        )

        expectReferences({ ...result, classReferences: [...references] }, [
          ['unresolved', 'classes', 'classes'],
        ])
      })
    })

    describe.each(['[class.active]', 'bind-class.active'])(
      'individual class target %s',
      (target) => {
        it.each(correlations)('preserves evidence for %j', (correlation) => {
          const attribute = `${target}="enabled"`
          const result = external(`<div ${attribute}></div>`)
          const resolution = requireDynamic(requireValue(result.resolutions[0]))

          const references = extractUnresolvedClassBinding(
            { ...resolution, correlation },
            result.source,
          )

          expectReferences({ ...result, classReferences: [...references] }, [
            ['unresolved', attribute, attribute],
          ])
        })
      },
    )

    it('preserves unavailable bindings inside ICU expressions', () => {
      const attribute = '[class.active]="active"'
      const result = external(
        `<section>{count, plural, other {<div ${attribute}></div>}}</section>`,
      )

      expectReferences(result, [['unresolved', attribute, attribute]])
    })
  })

  describe('authored and transformed target mismatches', () => {
    it.each([
      ['[class]', '[ngClass]'],
      ['[class]', '[id]'],
      ['[ngClass]', '[class]'],
      ['[attr.class]', '[class]'],
      ['[class.active]', '[class]'],
      ['[class.active]', '[style.width]'],
    ])('preserves %s when correlated with %s', (target, other) => {
      const attribute = `${target}="value"`
      const result = external(`<div ${attribute}></div>`)
      const unrelated = external(`<div ${other}="value"></div>`)

      const resolution = requireDynamic(requireValue(result.resolutions[0]))
      const otherResolution = requireDynamic(requireValue(unrelated.resolutions[0]))

      expect(otherResolution.correlation.status).toBe('resolved')

      const references = extractUnresolvedClassBinding(
        {
          ...resolution,
          correlation: otherResolution.correlation,
        },
        result.source,
      )

      const expected = target.startsWith('[class.') ? attribute : 'value'

      expectReferences({ ...result, classReferences: [...references] }, [
        ['unresolved', expected, expected],
      ])
    })
  })

  describe('supported bindings are delegated', () => {
    it.each([
      '[class]="classes"',
      '[ngClass]="classes"',
      '[attr.class]="classes"',
      'bind-class="classes"',
      'bind-ngClass="classes"',
      'bind-attr.class="classes"',
      '[class.active]="enabled"',
      'bind-class.active="enabled"',
      '[class.active]="false"',
      '[class.active]="true"',
      '[class]="\'card\'"',
      "[ngClass]=\"['card', 'surface']\"",
      '[ngClass]="{ active: enabled }"',
      '[class]=""',
      '[class.active]=""',
      'class="card {{ variant }}"',
      'ngClass="card {{ variant }}"',
      'attr.class="card {{ variant }}"',
    ])('delegates %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [])
    })
  })

  describe('unrelated and excluded attributes', () => {
    it.each([
      'class="card surface"',
      'ngClass="card surface"',
      'attr.class="card surface"',
      'id="card"',
      '[id]="value"',
      '[id]="value +"',
      '[className]="classes"',
      '[className.active]="enabled"',
      '[style.class]="value"',
      '[(value)]="value"',
      'bindon-value="value"',
      '(click)="activate()"',
      '#class',
      'i18n-class',
      'title="card {{ variant"',
      'title="{{ variant + }}"',
    ])('ignores %s', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [])
    })

    it('ignores non-bindable descendants', () => {
      const result = external(
        '<section ngNonBindable><div [class.active]="enabled +"></div></section>',
      )

      expectReferences(result, [])
    })
  })

  describe('source preservation', () => {
    it('preserves entity spelling in malformed expressions', () => {
      const value = 'v&#97;riant +'
      const result = external(`<div [class]="${value}"></div>`)

      expectReferences(result, [['unresolved', value, value]])
    })

    it('preserves whitespace in malformed expressions', () => {
      const value = '  variant +  '
      const result = external(`<div [class]="${value}"></div>`)

      expectReferences(result, [['unresolved', value, value]])
    })

    it('preserves empty unsupported attributes', () => {
      const attribute = '[(class)]=""'
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })

    it('preserves valueless unsupported attributes', () => {
      const attribute = '[(class)]'
      const result = external(`<div ${attribute}></div>`)

      expectReferences(result, [['unresolved', attribute, attribute]])
    })

    it('preserves authored order and duplicate references', () => {
      const result = external(
        '<div [class]="value +" [ngClass]="value +"></div>' + '<p [(class)]="classes"></p>',
      )

      expectReferences(result, [
        ['unresolved', 'value +', 'value +'],
        ['unresolved', 'value +', 'value +'],
        ['unresolved', '[(class)]="classes"', '[(class)]="classes"'],
      ])
    })

    it('does not duplicate structural directive host references', () => {
      const result = external('<div *ngIf="visible" [class]="value +"></div>')

      expectReferences(result, [['unresolved', 'value +', 'value +']])
    })
  })

  describe('inline template source mapping', () => {
    it('maps malformed expressions to original TypeScript source', () => {
      const result = inline(String.raw`'<div [class]="v\u0061riant +"></div>'`)

      expectReferences(
        result,
        [['unresolved', 'variant +', String.raw`v\u0061riant +`]],
        result.component,
      )
    })

    it('maps unsupported attributes to original TypeScript source', () => {
      const result = inline(String.raw`'<div [(class.\u0061ctive)]="enabled"></div>'`)

      expectReferences(
        result,
        [['unresolved', '[(class.active)]="enabled"', String.raw`[(class.\u0061ctive)]="enabled"`]],
        result.component,
      )
    })

    it('preserves HTML entities alongside TypeScript escapes', () => {
      const result = inline(String.raw`'<div class="c\u0061rd&#32;{{ variant"></div>'`)

      expectReferences(
        result,
        [['unresolved', 'card&#32;{{ variant', String.raw`c\u0061rd&#32;{{ variant`]],
        result.component,
      )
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

      const result = external('<div [class]="variant +" [(ngClass)]="classes"></div>', component)

      expectReferences(
        result,
        [
          ['unresolved', 'variant +', 'variant +'],
          ['unresolved', '[(ngClass)]="classes"', '[(ngClass)]="classes"'],
        ],
        component,
      )
    })
  })
})
