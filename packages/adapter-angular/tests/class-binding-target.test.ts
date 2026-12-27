import {
  BindingType,
  HtmlParser,
  parseTemplate,
  type TmplAstBoundAttribute,
} from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { identifyClassBindingTarget } from '../src/class-binding-target.js'

function parseBinding(markup: string): TmplAstBoundAttribute {
  const content = `<div ${markup}></div>`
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

  const attribute = attributes[0]

  if (attribute === undefined) {
    throw new Error('Expected an authored attribute')
  }

  const index = createBindingIndex(transformed.nodes)
  const bindings = index.get(attribute.sourceSpan)

  expect(bindings).toHaveLength(1)

  const binding = bindings[0]

  if (binding === undefined) {
    throw new Error('Expected a transformed binding')
  }

  return binding
}

describe('identifyClassBindingTarget', () => {
  describe('class value bindings', () => {
    it.each([
      '[class]="classes"',
      ` [class]="'card surface'"`,
      'bind-class="classes"',
      'class="{{ classes }}"',
      'class="card {{ variant }}"',
      '[class]=""',
      '[class]',
    ])('identifies %s', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBe('class-value')
    })
  })

  describe('class attribute bindings', () => {
    it.each([
      '[attr.class]="classes"',
      `[attr.class]="'card'"`,
      'bind-attr.class="classes"',
      '[attr.class]=""',
    ])('identifies %s', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBe('class-attribute')
    })
  })

  describe('NgClass bindings', () => {
    it.each([
      '[ngClass]="classes"',
      `[ngClass]="'card surface'"`,
      `[ngClass]="['card', 'surface']"`,
      '[ngClass]="{ active: enabled }"',
      'bind-ngClass="classes"',
      'ngClass="{{ classes }}"',
      '[ngClass]=""',
    ])('identifies %s', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBe('ng-class')
    })
  })

  describe('individual class bindings', () => {
    it.each([
      '[class.active]="true"',
      '[class.active]="false"',
      '[class.active]="enabled"',
      'bind-class.active="enabled"',
      '[class.foo-bar]="enabled"',
      '[class.foo.bar]="enabled"',
      '[class.foo:bar]="enabled"',
      '[class.hover:bg-red-500]="enabled"',
      '[class.foo&amp;bar]="enabled"',
      '[class.class]="enabled"',
      '[class.ngClass]="enabled"',
      '[class.active]=""',
      '[class.active]',
    ])('identifies %s', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBe('class-toggle')
    })

    it.each(['[class.]="enabled"', '[class.foo bar]="enabled"'])(
      'leaves class name validation to the consumer for %s',
      (markup) => {
        expect(identifyClassBindingTarget(parseBinding(markup))).toBe('class-toggle')
      },
    )
  })

  describe('unsupported class-related bindings', () => {
    it.each([
      '[(class)]="classes"',
      '[(ngClass)]="classes"',
      'bindon-class="classes"',
      'bindon-ngClass="classes"',
    ])('identifies %s as unsupported', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBe('unsupported')
    })
  })

  describe('unrelated bindings', () => {
    it.each([
      '[title]="label"',
      'bind-title="label"',
      'title="{{ label }}"',
      '[className]="classes"',
      '[Class]="classes"',
      '[CLASS]="classes"',
      '[ngclass]="classes"',
      '[NgClass]="classes"',
      '[attr.title]="label"',
      '[attr.CLASS]="classes"',
      '[attr.ngClass]="classes"',
      '[attr.class.active]="enabled"',
      '[attr.data-class]="classes"',
      '[style]="styles"',
      '[style.class]="classes"',
      '[style.ngClass]="classes"',
      '[style.width.px]="width"',
      '[(value)]="value"',
      '[(ngModel)]="value"',
      '[(className)]="classes"',
      '[(Class)]="classes"',
      '[(ngclass)]="classes"',
    ])('ignores %s', (markup) => {
      expect(identifyClassBindingTarget(parseBinding(markup))).toBeUndefined()
    })

    it.each([BindingType.LegacyAnimation, BindingType.Animation])(
      'ignores animation binding type %s',
      (type) => {
        const binding = parseBinding('[class]="classes"')

        const animation: TmplAstBoundAttribute = {
          ...binding,
          type,
          visit: binding.visit.bind(binding),
        }

        expect(identifyClassBindingTarget(animation)).toBeUndefined()
      },
    )
  })

  it('does not mutate the binding', () => {
    const binding = Object.freeze(parseBinding('[class.active]="enabled"'))

    expect(identifyClassBindingTarget(binding)).toBe('class-toggle')
    expect(binding.name).toBe('active')
    expect(binding.type).toBe(BindingType.Class)
  })
})
