import {
  ASTWithSource,
  BindingType,
  HtmlParser,
  parseTemplate,
  type TmplAstBoundAttribute,
} from '@angular/compiler'
import { describe, expect, it, vi } from 'vitest'
import { resolveAttribute } from '../src/attribute-resolution.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function parse(content: string) {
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

  const attributes = collectAuthoredElements(authored.rootNodes).flatMap(
    ({ element }) => element.attrs,
  )

  const index = createBindingIndex(transformed.nodes)

  return { attributes, index }
}

function resolve(markup: string, nonBindable = false) {
  const { attributes, index } = parse(`<div ${markup}></div>`)
  const attribute = requireValue(attributes[0])

  return resolveAttribute(attribute, index, nonBindable)
}

function bindingFixture() {
  const { attributes, index } = parse('<div [class]="classes"></div>')
  const attribute = requireValue(attributes[0])
  const binding = requireValue(index.get(attribute.sourceSpan)[0])

  return { attribute, binding, index }
}

describe('resolveAttribute', () => {
  describe('static attributes', () => {
    it.each([
      'class="card surface"',
      'id="main"',
      'title="Hello"',
      'disabled',
      'hidden=""',
      'style="color: red"',
      'ngClass="card"',
      'ngNonBindable',
      'data-class="card"',
      'data-bind-title="label"',
      'data-[title]="label"',
      'BIND-title="label"',
      'animate.enter="fade"',
      'aria-label="Hello"',
      'CLASS="card"',
    ])('resolves %s as static', (markup) => {
      expect(resolve(markup).status).toBe('static')
    })

    it('retains the original authored attribute', () => {
      const { attributes, index } = parse('<div class="card"></div>')
      const attribute = requireValue(attributes[0])
      const result = resolveAttribute(attribute, index, false)

      expect(result).toEqual({
        status: 'static',
        attribute,
      })

      expect(result.attribute).toBe(attribute)
    })

    it('preserves decoded attribute values', () => {
      const result = resolve('class="card&#32;surface"')

      expect(result.status).toBe('static')
      expect(result.attribute.value).toBe('card surface')
    })
  })

  describe('resolved dynamic attributes', () => {
    it.each([
      ['[title]="label"', 'binding', BindingType.Property, 'title'],
      ['[Title]="label"', 'binding', BindingType.Property, 'Title'],
      ['[class]="classes"', 'binding', BindingType.Property, 'class'],
      ['[class.active]="enabled"', 'binding', BindingType.Class, 'active'],
      ['[attr.title]="label"', 'binding', BindingType.Attribute, 'title'],
      ['[attr.class]="classes"', 'binding', BindingType.Attribute, 'class'],
      ['[style]="styles"', 'binding', BindingType.Property, 'style'],
      ['[style.color]="color"', 'binding', BindingType.Style, 'color'],
      ['[style.width.px]="width"', 'binding', BindingType.Style, 'width'],
      ['[ngClass]="classes"', 'binding', BindingType.Property, 'ngClass'],
      ['bind-title="label"', 'binding', BindingType.Property, 'title'],
      ['bind-class.active="enabled"', 'binding', BindingType.Class, 'active'],
      ['bind-attr.title="label"', 'binding', BindingType.Attribute, 'title'],
      ['[(value)]="value"', 'two-way', BindingType.TwoWay, 'value'],
      ['bindon-value="value"', 'two-way', BindingType.TwoWay, 'value'],
      ['class="card {{ variant }}"', 'interpolation', BindingType.Property, 'class'],
      ['title="{{ label }}"', 'interpolation', BindingType.Property, 'title'],
      ['class="&#123;&#123; variant &#125;&#125;"', 'interpolation', BindingType.Property, 'class'],
    ])('resolves %s with compiler evidence', (markup, kind, type, name) => {
      const result = resolve(markup)

      expect(result).toMatchObject({
        status: 'dynamic',
        kind,
        correlation: {
          status: 'resolved',
          binding: { type, name },
        },
      })
    })

    it('retains style unit information', () => {
      expect(resolve('[style.width.px]="width"')).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          binding: {
            type: BindingType.Style,
            name: 'width',
            unit: 'px',
          },
        },
      })
    })

    it('retains the original attribute and expression objects', () => {
      const { attribute, binding, index } = bindingFixture()
      const result = resolveAttribute(attribute, index, false)

      expect(result.attribute).toBe(attribute)

      if (result.status !== 'dynamic' || result.correlation.status !== 'resolved') {
        throw new Error('Expected a resolved dynamic attribute')
      }

      expect(result.correlation.binding).toBe(binding)
      expect(result.correlation.expression).toBe(binding.value)
      expect(result.correlation.expression).toBeInstanceOf(ASTWithSource)
    })

    it('retains decoded expression evidence', () => {
      expect(resolve('[class]="&quot;card&#32;surface&quot;"')).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          expression: {
            source: '"card surface"',
          },
        },
      })
    })

    it('resolves structural directive binding duplicates', () => {
      const { attributes, index } = parse('<div *ngIf="visible" [class.active]="enabled"></div>')

      const attribute = requireValue(attributes.find((entry) => entry.name === '[class.active]'))

      expect(resolveAttribute(attribute, index, false)).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          binding: {
            type: BindingType.Class,
            name: 'active',
          },
        },
      })
    })

    it('preserves distinct duplicate authored bindings', () => {
      const { attributes, index } = parse(
        '<div [class.active]="first" [class.active]="second"></div>',
      )

      const results = attributes.map((attribute) => resolveAttribute(attribute, index, false))

      expect(results).toMatchObject([
        {
          status: 'dynamic',
          correlation: {
            status: 'resolved',
            expression: { source: 'first' },
          },
        },
        {
          status: 'dynamic',
          correlation: {
            status: 'resolved',
            expression: { source: 'second' },
          },
        },
      ])
    })
  })

  describe('excluded attributes', () => {
    it.each([
      ['(click)="save()"', 'event'],
      ['on-click="save()"', 'event'],
      ['(@fade.done)="finished()"', 'event'],
      ['(animate.leave)="finished()"', 'event'],
      ['#field', 'reference'],
      ['#field="ngModel"', 'reference'],
      ['ref-field', 'reference'],
      ['let-item', 'variable'],
      ['let-index="index"', 'variable'],
      ['*ngIf="visible"', 'structural'],
      ['*ngFor="let item of items"', 'structural'],
      ['@fade', 'animation'],
      ['[@fade]="state"', 'animation'],
      ['bind-@fade="state"', 'animation'],
      ['[animate.enter]="animation"', 'animation'],
      ['[animate.leave]="animation"', 'animation'],
      ['i18n', 'internationalization'],
      ['i18n-title', 'internationalization'],
    ])('excludes %s for reason %s', (markup, reason) => {
      expect(resolve(markup)).toMatchObject({
        status: 'excluded',
        reason,
      })
    })

    it('does not correlate syntax-excluded attributes', () => {
      const { attributes } = parse('<button (click)="save()"></button>')
      const attribute = requireValue(attributes[0])
      const get = vi.fn(() => [])

      expect(resolveAttribute(attribute, { get }, false)).toEqual({
        status: 'excluded',
        attribute,
        reason: 'event',
      })

      expect(get).not.toHaveBeenCalled()
    })

    it.each([BindingType.LegacyAnimation, BindingType.Animation])(
      'excludes correlated animation binding type %s',
      (type) => {
        const { attribute, binding } = bindingFixture()

        const animation: TmplAstBoundAttribute = {
          ...binding,
          type,
          visit: binding.visit.bind(binding),
        }

        expect(resolveAttribute(attribute, { get: () => [animation] }, false)).toEqual({
          status: 'excluded',
          attribute,
          reason: 'animation',
        })
      },
    )
  })

  describe('missing and unresolved evidence', () => {
    it.each([
      ['[class]="classes"', 'binding'],
      ['bind-class="classes"', 'binding'],
      ['[(value)]="value"', 'two-way'],
      ['class="card {{ variant }}"', 'interpolation'],
      ['class="card {{ variant"', 'interpolation'],
    ])('preserves %s without transformed evidence', (markup, kind) => {
      const { attributes } = parse(`<div ${markup}></div>`)
      const attribute = requireValue(attributes[0])

      expect(resolveAttribute(attribute, { get: () => [] }, false)).toEqual({
        status: 'dynamic',
        attribute,
        kind,
        correlation: {
          status: 'missing',
        },
      })
    })

    it('preserves incomplete interpolation as a dynamic candidate', () => {
      expect(resolve('class="card {{ variant"')).toMatchObject({
        status: 'dynamic',
        kind: 'interpolation',
        correlation: {
          status: 'missing',
        },
      })
    })

    it('preserves malformed binding expressions', () => {
      expect(resolve('[class]="("')).toMatchObject({
        status: 'dynamic',
        kind: 'binding',
        correlation: {
          status: 'unresolved',
          reason: 'malformed-expression',
        },
      })
    })

    it('preserves bindings inside ICU cases without transformed evidence', () => {
      const { attributes, index } = parse(
        '<div>{count, plural, other {<span [class.active]="enabled">Items</span>}}</div>',
      )

      const attribute = requireValue(attributes[0])

      expect(resolveAttribute(attribute, index, false)).toMatchObject({
        status: 'dynamic',
        kind: 'binding',
        correlation: {
          status: 'missing',
        },
      })
    })

    it('preserves ambiguous binding candidates', () => {
      const { attribute, binding } = bindingFixture()

      const duplicate: TmplAstBoundAttribute = {
        ...binding,
        visit: binding.visit.bind(binding),
      }

      expect(resolveAttribute(attribute, { get: () => [binding, duplicate] }, false)).toMatchObject(
        {
          status: 'dynamic',
          correlation: {
            status: 'unresolved',
            reason: 'ambiguous-candidates',
          },
        },
      )
    })

    it('preserves unsupported expression evidence', () => {
      const { attribute, binding } = bindingFixture()

      if (!(binding.value instanceof ASTWithSource)) {
        throw new Error('Expected an expression with source')
      }

      const unsupported: TmplAstBoundAttribute = {
        ...binding,
        value: binding.value.ast,
        visit: binding.visit.bind(binding),
      }

      expect(resolveAttribute(attribute, { get: () => [unsupported] }, false)).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'unresolved',
          reason: 'unsupported-expression',
        },
      })
    })

    it('preserves expression source mismatches', () => {
      const { binding } = bindingFixture()
      const { attributes } = parse('<div [class]="different"></div>')
      const attribute = requireValue(attributes[0])

      expect(resolveAttribute(attribute, { get: () => [binding] }, false)).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'unresolved',
          reason: 'expression-source-mismatch',
        },
      })
    })

    it('does not classify ordinary syntax as static when binding evidence conflicts', () => {
      const { binding } = bindingFixture()
      const { attributes } = parse('<div class="card"></div>')
      const attribute = requireValue(attributes[0])

      expect(resolveAttribute(attribute, { get: () => [binding] }, false)).toMatchObject({
        status: 'dynamic',
        kind: 'static',
        correlation: {
          status: 'unresolved',
          reason: 'expression-source-mismatch',
        },
      })
    })

    it('accepts resolved compiler evidence for ordinary attribute syntax', () => {
      const { binding } = bindingFixture()
      const { attributes } = parse('<div class="classes"></div>')
      const attribute = requireValue(attributes[0])

      expect(resolveAttribute(attribute, { get: () => [binding] }, false)).toMatchObject({
        status: 'dynamic',
        kind: 'static',
        correlation: {
          status: 'resolved',
        },
      })
    })
  })

  describe('empty and valueless bindings', () => {
    it('preserves explicitly empty expression evidence', () => {
      const result = resolve('[class.active]=""')

      expect(result).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          expression: { source: '' },
        },
      })

      const span = requireValue(result.attribute.valueSpan)

      expect(span.start.offset).toBe(span.end.offset)
    })

    it('preserves valueless bindings without inventing a value span', () => {
      const result = resolve('[class.active]')

      expect(result).toMatchObject({
        status: 'dynamic',
        correlation: {
          status: 'resolved',
          expression: { source: '' },
        },
      })

      expect(result.attribute.valueSpan == null).toBe(true)
    })
  })

  describe('non-bindable context', () => {
    it.each([
      'class="card"',
      'class="{{ variant }}"',
      '[class]="classes"',
      '[class.active]="enabled"',
      'bind-class="classes"',
      '[(value)]="value"',
      '(click)="save()"',
      '#field',
      'let-item',
      '*ngIf="visible"',
      '[@fade]="state"',
      '[animate.enter]="animation"',
      'i18n-title',
    ])('preserves %s as static in a non-bindable region', (markup) => {
      expect(resolve(markup, true).status).toBe('static')
    })

    it('does not consult the binding index in non-bindable context', () => {
      const { attribute } = bindingFixture()
      const get = vi.fn(() => [])

      expect(resolveAttribute(attribute, { get }, true)).toEqual({
        status: 'static',
        attribute,
      })

      expect(get).not.toHaveBeenCalled()
    })

    it('retains bindings on the non-bindable host when context is active', () => {
      const { attributes, index } = parse('<div ngNonBindable [title]="label"></div>')

      expect(
        attributes.map((attribute) => resolveAttribute(attribute, index, false)),
      ).toMatchObject([
        {
          status: 'static',
        },
        {
          status: 'dynamic',
          correlation: {
            status: 'resolved',
          },
        },
      ])
    })

    it('preserves literal attributes in non-bindable descendants', () => {
      const { attributes, index } = parse(
        '<div ngNonBindable><span [title]="label" class="{{ variant }}"></span></div>',
      )

      const descendants = attributes.slice(1)

      expect(descendants).toHaveLength(2)

      for (const attribute of descendants) {
        expect(resolveAttribute(attribute, index, true)).toEqual({
          status: 'static',
          attribute,
        })
      }
    })
  })
})
