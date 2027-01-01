import { HtmlParser, parseTemplate } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import type { ClassBindingScope } from '../src/class-binding-scope.js'
import { resolveElementClassBindingScope } from '../src/element-class-binding-scope.js'
import { collectNonBindableElements } from '../src/non-bindable.js'

function inspect(
  content: string,
  compilationScope: ClassBindingScope = 'ng-class',
  evidence: 'available' | 'missing' | 'ambiguous' = 'available',
) {
  const uri = 'file:///component.html'

  const authored = new HtmlParser().parse(content, uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const transformed = parseTemplate(content, uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  const elements = collectAuthoredElements(authored.rootNodes)
  const nonBindable = collectNonBindableElements(elements)
  const index = createBindingIndex(
    evidence === 'missing'
      ? []
      : evidence === 'ambiguous'
        ? [...transformed.nodes, ...transformed.nodes]
        : transformed.nodes,
  )

  return elements.map(({ element }) => {
    const suppressed = nonBindable.has(element)
    return resolveElementClassBindingScope(element, index, compilationScope, suppressed)
  })
}

describe('Angular element class binding scope', () => {
  it('returns no classifications for empty markup', () => {
    expect(inspect('')).toEqual([])
  })

  describe('native elements within an NgClass compilation scope', () => {
    it.each([
      '<div></div>',
      '<div class="card"></div>',
      '<div [class]="classes"></div>',
      '<div [class.active]="enabled"></div>',
      '<div [attr.class]="classes"></div>',
      '<div class="{{ classes }}"></div>',
      '<div ngclass="active"></div>',
      '<div NGCLASS="active"></div>',
      '<div data-ngClass="active"></div>',
      '<div title="ngClass"></div>',
      '<div class="ngClass"></div>',
      '<div #ngClass></div>',
      '<div [attr.ngClass]="classes"></div>',
      '<div bind-attr.ngClass="classes"></div>',
      '<div *ngClass="classes"></div>',
    ])('retains native scope for %s', (content) => {
      expect(inspect(content)).toEqual(['native'])
    })
  })

  describe('established directive applicability', () => {
    it.each([
      '<div ngClass></div>',
      '<div ngClass=""></div>',
      '<div ngClass="active"></div>',
      '<div [ngClass]="classes"></div>',
      '<div bind-ngClass="classes"></div>',
      '<div ngClass="{{ classes }}"></div>',
      '<div (ngClass)="handle()"></div>',
      '<div on-ngClass="handle()"></div>',
      '<div [(ngClass)]="classes"></div>',
      '<div bindon-ngClass="classes"></div>',
      '<div *ngIf="enabled" ngClass="active"></div>',
      '<ng-template ngClass="active"></ng-template>',
      '@if (enabled) { <div ngClass="active"></div> }',
      '@for (item of items; track item) { <div ngClass="active"></div> }',
      '<div class="card" [ngClass]="classes"></div>',
      '<div [class]="base" [ngClass]="classes"></div>',
      '<div [class.active]="enabled" [ngClass]="classes"></div>',
    ])('establishes NgClass applicability for %s', (content) => {
      expect(inspect(content)).toEqual(['ng-class'])
    })
  })

  describe('uncertain directive applicability', () => {
    it.each(['missing', 'ambiguous'] as const)(
      'preserves uncertainty with %s transformed evidence',
      (evidence) => {
        expect(inspect('<div ngClass="active"></div>', 'ng-class', evidence)).toEqual(['unknown'])

        expect(inspect('<div></div>', 'ng-class', evidence)).toEqual(['unknown'])
      },
    )

    it('does not require transformed evidence in established native scope', () => {
      expect(inspect('<div ngClass="active"></div>', 'native', 'missing')).toEqual(['native'])
    })

    it('preserves unknown compilation scope despite matching evidence', () => {
      expect(inspect('<div ngClass="active"></div>', 'unknown')).toEqual(['unknown'])
    })

    it('preserves literal descendants without transformed evidence', () => {
      expect(
        inspect('<div ngNonBindable><span ngClass="active"></span></div>', 'ng-class', 'missing'),
      ).toEqual(['unknown', 'native'])
    })
  })

  describe('compilation-scope restrictions', () => {
    it.each([
      '<div></div>',
      '<div [class]="classes"></div>',
      '<div ngClass="active"></div>',
      '<div [ngClass]="classes"></div>',
    ])('does not establish an unavailable directive for %s', (content) => {
      expect(inspect(content, 'native')).toEqual(['native'])
      expect(inspect(content, 'unknown')).toEqual(['unknown'])
    })
  })

  describe('element isolation', () => {
    it('does not propagate directive applicability to descendants', () => {
      expect(inspect('<div ngClass="active"><span [class]="classes"></span></div>')).toEqual([
        'ng-class',
        'native',
      ])
    })

    it('does not propagate directive applicability to ancestors or siblings', () => {
      expect(inspect('<section><div ngClass="active"></div><p></p></section>')).toEqual([
        'native',
        'ng-class',
        'native',
      ])
    })

    it('distinguishes attribute bindings from directive inputs on siblings', () => {
      expect(inspect('<div [attr.ngClass]="classes"></div><p [ngClass]="classes"></p>')).toEqual([
        'native',
        'ng-class',
      ])
    })
  })

  describe('non-bindable markup', () => {
    it('preserves applicability on the marker host', () => {
      expect(inspect('<div ngNonBindable ngClass="active"><span></span></div>')).toEqual([
        'ng-class',
        'native',
      ])
    })

    it('does not activate static directive syntax in suppressed descendants', () => {
      expect(inspect('<div ngNonBindable><span ngClass="active"></span></div>')).toEqual([
        'native',
        'native',
      ])
    })

    it('does not activate bound directive syntax in suppressed descendants', () => {
      expect(inspect('<div ngNonBindable><span [ngClass]="classes"></span></div>')).toEqual([
        'native',
        'native',
      ])
    })

    it('establishes literal descendant scope even with unknown compilation scope', () => {
      expect(inspect('<div ngNonBindable><span ngClass="active"></span></div>', 'unknown')).toEqual(
        ['unknown', 'native'],
      )
    })

    it('restores ordinary applicability outside suppressed regions', () => {
      expect(
        inspect(
          '<div ngNonBindable><span ngClass="active"></span></div>' + '<p ngClass="active"></p>',
        ),
      ).toEqual(['native', 'native', 'ng-class'])
    })
  })
})
