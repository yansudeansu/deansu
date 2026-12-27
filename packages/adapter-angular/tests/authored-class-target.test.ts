import { describe, expect, it } from 'vitest'
import { classifyAttributeSyntax } from '../src/attribute-kind.js'
import { identifyAuthoredClassTarget } from '../src/authored-class-target.js'

describe('identifyAuthoredClassTarget', () => {
  describe('whole-class bindings', () => {
    it.each([
      ['[class]', 'class-value'],
      ['bind-class', 'class-value'],
      ['[ngClass]', 'ng-class'],
      ['bind-ngClass', 'ng-class'],
      ['[attr.class]', 'class-attribute'],
      ['bind-attr.class', 'class-attribute'],
    ])('identifies %s as %s', (name, expected) => {
      const kind = classifyAttributeSyntax(name, 'classes')

      expect(identifyAuthoredClassTarget(name, kind)).toBe(expected)
    })
  })

  describe('individual class bindings', () => {
    it.each([
      '[class.active]',
      'bind-class.active',
      '[class.card-primary]',
      '[class.hover:active]',
      '[class.日本語]',
      '[class.]',
      'bind-class.',
    ])('identifies %s as a class toggle', (name) => {
      const kind = classifyAttributeSyntax(name, 'enabled')

      expect(identifyAuthoredClassTarget(name, kind)).toBe('class-toggle')
    })
  })

  describe('unsupported two-way bindings', () => {
    it.each([
      '[(class)]',
      '[(ngClass)]',
      '[(attr.class)]',
      '[(class.active)]',
      '[(class.)]',
      'bindon-class',
      'bindon-ngClass',
      'bindon-attr.class',
      'bindon-class.active',
      'bindon-class.',
    ])('identifies %s as unsupported', (name) => {
      const kind = classifyAttributeSyntax(name, 'classes')

      expect(identifyAuthoredClassTarget(name, kind)).toBe('unsupported')
    })
  })

  describe('interpolation', () => {
    it.each([
      ['class', 'class-value'],
      ['ngClass', 'ng-class'],
      ['attr.class', 'class-attribute'],
    ])('identifies interpolation on %s', (name, expected) => {
      const kind = classifyAttributeSyntax(name, 'card {{ variant }}')

      expect(identifyAuthoredClassTarget(name, kind)).toBe(expected)
    })

    it.each(['class', 'ngClass', 'attr.class'])(
      'identifies incomplete interpolation on %s',
      (name) => {
        const kind = classifyAttributeSyntax(name, 'card {{ variant')

        expect(identifyAuthoredClassTarget(name, kind)).toBeDefined()
      },
    )
  })

  describe('unrelated binding targets', () => {
    it.each([
      '[id]',
      '[title]',
      '[className]',
      '[className.active]',
      '[attr.className]',
      '[style.class]',
      '[classify]',
      '[Class]',
      '[ngclass]',
      '[attr.Class]',
      'bind-id',
      'bind-className',
      'bind-classify',
      '[(value)]',
      '[(className)]',
      '[(style.class)]',
      'bindon-value',
      'bindon-className',
      'bind-',
      'bindon-',
      '[]',
      '[()]',
    ])('ignores %s', (name) => {
      const kind = classifyAttributeSyntax(name, 'value')

      expect(identifyAuthoredClassTarget(name, kind)).toBeUndefined()
    })
  })

  describe('unrelated interpolation targets', () => {
    it.each([
      'id',
      'title',
      'className',
      'class.active',
      'classify',
      'style.class',
      'attr.className',
      'Class',
      'ngclass',
    ])('ignores interpolation on %s', (name) => {
      const kind = classifyAttributeSyntax(name, '{{ value }}')

      expect(identifyAuthoredClassTarget(name, kind)).toBeUndefined()
    })
  })

  describe('static and excluded syntax', () => {
    it.each([
      'class',
      'ngClass',
      'attr.class',
      'class.active',
      '(class)',
      'on-class',
      '#class',
      'ref-class',
      'let-class',
      '*class',
      '@class',
      '[@class]',
      'bind-@class',
      'i18n',
      'i18n-class',
    ])('ignores %s', (name) => {
      const kind = classifyAttributeSyntax(name, 'card')

      expect(identifyAuthoredClassTarget(name, kind)).toBeUndefined()
    })
  })

  describe('incomplete binding delimiters', () => {
    it.each([
      '[class',
      '[ngClass',
      '[attr.class',
      '[class.active',
      '[(class',
      '[(class]',
      '[(class)',
      '[(ngClass',
    ])('does not infer a target from %s', (name) => {
      const kind = classifyAttributeSyntax(name, 'value')

      expect(identifyAuthoredClassTarget(name, kind)).toBeUndefined()
    })
  })
})
