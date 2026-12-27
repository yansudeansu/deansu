import { HtmlParser } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { classifyAttributeSyntax } from '../src/attribute-kind.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'

describe('classifyAttributeSyntax', () => {
  describe('static attributes', () => {
    it.each([
      ['class', 'card surface'],
      ['id', 'main'],
      ['title', 'Hello'],
      ['disabled', ''],
      ['hidden', ''],
      ['style', 'color: red'],
      ['ngClass', 'card'],
      ['ngNonBindable', ''],
      ['data-class', 'card'],
      ['data-bind-title', 'label'],
      ['data-[title]', 'label'],
      ['DATA-bind-title', 'label'],
      ['animate.enter', 'fade'],
      ['animate.leave', 'fade'],
      ['aria-label', 'Hello'],
      [':xlink:href', '#icon'],
      [':xml:lang', 'en'],
      ['xmlns', 'http://www.w3.org/2000/svg'],
      ['title', '{value}'],
      ['title', 'value }}'],
      ['title', ''],
    ])('classifies %s=%s as static', (name, value) => {
      expect(classifyAttributeSyntax(name, value)).toBe('static')
    })
  })

  describe('bindings', () => {
    it.each([
      '[title]',
      '[Title]',
      '[class]',
      '[class.active]',
      '[attr.title]',
      '[attr.class]',
      '[attr.xlink:href]',
      '[style]',
      '[style.color]',
      '[style.width.px]',
      '[ngClass]',
      '[ngStyle]',
      'bind-title',
      'bind-class',
      'bind-class.active',
      'bind-attr.title',
      'bind-style.width.px',
      '[animate.enter]',
      '[animate.leave]',
    ])('classifies %s as a binding', (name) => {
      expect(classifyAttributeSyntax(name, 'expression')).toBe('binding')
    })

    it.each(['[', '[class', '[class.active', 'bind-'])(
      'recognizes incomplete binding syntax %s',
      (name) => {
        expect(classifyAttributeSyntax(name, '')).toBe('binding')
      },
    )
  })

  describe('two-way bindings', () => {
    it.each([
      '[(ngModel)]',
      '[(value)]',
      'bindon-ngModel',
      'bindon-value',
      '[(',
      '[(ngModel',
      'bindon-',
    ])('classifies %s as a two-way binding', (name) => {
      expect(classifyAttributeSyntax(name, 'value')).toBe('two-way')
    })
  })

  describe('event listeners', () => {
    it.each([
      '(click)',
      '(keydown.enter)',
      '(window:resize)',
      '(document:click)',
      'on-click',
      'on-keydown.enter',
      '(@fade.done)',
      '(animate.leave)',
      '(',
      '(click',
      'on-',
    ])('classifies %s as an event listener', (name) => {
      expect(classifyAttributeSyntax(name, 'handler()')).toBe('event')
    })
  })

  describe('template references', () => {
    it.each(['#field', '#card', 'ref-field', 'ref-card', '#', 'ref-'])(
      'classifies %s as a template reference',
      (name) => {
        expect(classifyAttributeSyntax(name, '')).toBe('reference')
      },
    )

    it('recognizes exported directive references', () => {
      expect(classifyAttributeSyntax('#field', 'ngModel')).toBe('reference')
    })
  })

  describe('template variables', () => {
    it.each(['let-item', 'let-index', 'let-value', 'let-'])(
      'classifies %s as a template variable',
      (name) => {
        expect(classifyAttributeSyntax(name, 'index')).toBe('variable')
      },
    )
  })

  describe('structural directives', () => {
    it.each(['*ngIf', '*ngFor', '*ngSwitchCase', '*custom', '*'])(
      'classifies %s as a structural directive',
      (name) => {
        expect(classifyAttributeSyntax(name, 'expression')).toBe('structural')
      },
    )
  })

  describe('legacy animation syntax', () => {
    it.each(['@fade', '[@fade]', 'bind-@fade', '@', '[@', 'bind-@'])(
      'classifies %s as animation syntax',
      (name) => {
        expect(classifyAttributeSyntax(name, 'state')).toBe('animation')
      },
    )
  })

  describe('internationalization metadata', () => {
    it.each(['i18n', 'i18n-title', 'i18n-aria-label', 'i18n-'])(
      'classifies %s as internationalization metadata',
      (name) => {
        expect(classifyAttributeSyntax(name, '')).toBe('internationalization')
      },
    )
  })

  describe('interpolation candidates', () => {
    it.each([
      ['class', '{{ variant }}'],
      ['class', 'card {{ variant }}'],
      ['class', '{{ first }} {{ second }}'],
      ['title', 'Hello {{ name }}'],
      ['title', '{{'],
      ['title', '{{ value'],
      ['title', 'card {{ variant'],
      ['title', '{{}}'],
      ['title', '{{\nvalue\n}}'],
      ['title', '{{ "value" }}'],
    ])('classifies %s=%s as an interpolation candidate', (name, value) => {
      expect(classifyAttributeSyntax(name, value)).toBe('interpolation')
    })
  })

  describe('case sensitivity', () => {
    it.each([
      'CLASS',
      'BIND-title',
      'Bind-title',
      'BINDON-value',
      'ON-click',
      'REF-field',
      'LET-item',
      'I18N',
      'I18N-title',
      'i18N-title',
    ])('preserves %s as static syntax', (name) => {
      expect(classifyAttributeSyntax(name, 'value')).toBe('static')
    })
  })

  describe('classification precedence', () => {
    it.each([
      ['[class]', 'binding'],
      ['bind-class', 'binding'],
      ['[(value)]', 'two-way'],
      ['bindon-value', 'two-way'],
      ['(click)', 'event'],
      ['on-click', 'event'],
      ['#field', 'reference'],
      ['ref-field', 'reference'],
      ['let-item', 'variable'],
      ['*ngIf', 'structural'],
      ['[@fade]', 'animation'],
      ['bind-@fade', 'animation'],
      ['@fade', 'animation'],
      ['i18n', 'internationalization'],
      ['i18n-title', 'internationalization'],
    ])('prioritizes %s syntax over interpolation', (name, kind) => {
      expect(classifyAttributeSyntax(name, '{{ value }}')).toBe(kind)
    })
  })

  describe('authored parser integration', () => {
    it.each([
      ['class="card"', 'static'],
      ['disabled', 'static'],
      ['[class.active]="enabled"', 'binding'],
      ['bind-class.active="enabled"', 'binding'],
      ['[(ngModel)]="value"', 'two-way'],
      ['(click)="save()"', 'event'],
      ['#field', 'reference'],
      ['let-item', 'variable'],
      ['*ngIf="visible"', 'structural'],
      ['[@fade]="state"', 'animation'],
      ['i18n-title', 'internationalization'],
      ['class="card {{ variant }}"', 'interpolation'],
      ['class="card {{ variant"', 'interpolation'],
      ['class="&#123;&#123; variant &#125;&#125;"', 'interpolation'],
      ['data-bind-title="label"', 'static'],
      ['data-[title]="label"', 'static'],
      ['BIND-title="label"', 'static'],
      ['animate.enter="fade"', 'static'],
      ['[animate.enter]="animation"', 'binding'],
    ])('classifies authored attribute %s', (markup, kind) => {
      const parsed = new HtmlParser().parse(`<div ${markup}></div>`, 'file:///component.html', {
        tokenizeBlocks: true,
        tokenizeLet: true,
        tokenizeExpansionForms: true,
      })

      const elements = collectAuthoredElements(parsed.rootNodes)
      const attributes = elements.flatMap(({ element }) => element.attrs)

      expect(attributes).toHaveLength(1)

      const attribute = attributes[0]

      if (attribute === undefined) {
        throw new Error('Expected an authored attribute')
      }

      expect(classifyAttributeSyntax(attribute.name, attribute.value)).toBe(kind)
    })
  })
})
