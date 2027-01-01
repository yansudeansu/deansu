import { HtmlParser, parseTemplate } from '@angular/compiler'
import type { MarkupElement, SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { discoverMarkup } from '../src/markup.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

function prepare(content: string, compilationScope: 'native' | 'ng-class' | 'unknown' = 'unknown') {
  const document: SourceDocument = {
    uri: 'file:///component.html',
    languageId: 'html',
    content,
  }

  const parsed = new HtmlParser().parse(content, document.uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  expect(parsed.errors).toEqual([])

  const transformed = parseTemplate(content, document.uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  return {
    authored: collectAuthoredElements(parsed.rootNodes),
    elements: discoverMarkup(
      parsed.rootNodes,
      createExternalTemplateSource(document),
      createBindingIndex(transformed.nodes),
      undefined,
      compilationScope,
    ).elements,
  }
}

function flatten(elements: readonly MarkupElement[]): readonly MarkupElement[] {
  return elements.flatMap((element) => [
    element,
    ...flatten(element.children),
    ...flatten(element.templateContent ?? []),
  ])
}

describe('Angular authored structural traversal', () => {
  it.each([
    ['<div></div>', false, false, false],
    ['@if (active) { <div></div> }', true, false, false],
    ['@for (item of items; track item) { <div></div> }', true, true, false],
    ['@defer { <div></div> }', true, false, false],
    ['<div *ngIf="active"></div>', false, false, true],
    ['<div *ngFor="let item of items"></div>', false, false, true],
    ['<div *customDirective="value"></div>', false, false, true],
  ] as const)(
    'preserves authored control-flow evidence for %s',
    (content, conditional, repeated, unknown) => {
      expect(prepare(content).authored[0]).toMatchObject({
        conditional,
        repeated,
        unknown,
      })
    },
  )

  it('preserves the authored parent through control-flow blocks', () => {
    const { authored } = prepare('<section>@if (active) { <div></div> }</section>')

    expect(authored[1]?.parent).toBe(authored[0]?.element)
    expect(authored[1]?.conditional).toBe(true)
  })

  it('propagates repetition to nested descendants', () => {
    const { authored } = prepare(
      '@for (item of items; track item) { <section><div></div></section> }',
    )

    expect(authored[1]).toMatchObject({
      conditional: true,
      repeated: true,
      unknown: false,
    })
  })

  it('preserves uncertainty within unresolved templates', () => {
    const { authored } = prepare('<ng-template><div></div></ng-template>')

    expect(authored[1]?.unknown).toBe(true)
  })

  it('propagates unresolved structural directives to descendants', () => {
    const { authored } = prepare('<section *customDirective="value"><div></div></section>')

    expect(authored[1]?.unknown).toBe(true)
  })
})

describe('Angular normalized structural evidence', () => {
  it('does not infer native identity from ordinary authored tags', () => {
    const [element] = prepare('<div></div>').elements

    expect(element?.identity).toBe('unknown')
    expect(element?.structuralEvidence).toEqual({
      presence: 'unknown',
      multiplicity: 'unknown',
      parent: 'unknown',
      children: 'unknown',
    })
  })

  it('preserves conditional branches independently', () => {
    const { elements } = prepare('@if (active) { <div></div> } @else { <span></span> }')

    expect(elements.map((element) => element.structuralEvidence)).toMatchObject([
      { presence: 'conditional', multiplicity: 'single' },
      { presence: 'conditional', multiplicity: 'single' },
    ])
  })

  it('distinguishes repeated content from an empty branch', () => {
    const { elements } = prepare(
      '@for (item of items; track item) { <div></div> } @empty { <span></span> }',
    )

    expect(elements.map((element) => element.structuralEvidence)).toMatchObject([
      { presence: 'conditional', multiplicity: 'repeated' },
      { presence: 'conditional', multiplicity: 'single' },
    ])
  })

  it('preserves switch branch evidence', () => {
    const { elements } = prepare(
      '@switch (value) { @case (1) { <div></div> } @default { <span></span> } }',
    )

    expect(elements).toHaveLength(2)

    for (const element of elements) {
      expect(element.structuralEvidence).toMatchObject({
        presence: 'conditional',
        multiplicity: 'single',
      })
    }
  })

  it('preserves deferred branch evidence', () => {
    const { elements } = prepare('@defer { <div></div> } @placeholder { <span></span> }')

    expect(elements).toHaveLength(2)

    for (const element of elements) {
      expect(element.structuralEvidence?.presence).toBe('conditional')
    }
  })

  it('preserves repeated evidence through descendants', () => {
    const { elements } = prepare(
      '@for (item of items; track item) { <section><div></div></section> }',
    )

    const descendants = flatten(elements)

    expect(descendants).toHaveLength(2)

    for (const element of descendants) {
      expect(element.structuralEvidence).toMatchObject({
        presence: 'conditional',
        multiplicity: 'repeated',
      })
    }
  })

  it('preserves uncertainty for unresolved structural directives', () => {
    const { elements } = prepare('@if (active) { <div *customDirective="value"></div> }')

    expect(elements[0]?.structuralEvidence).toMatchObject({
      presence: 'unknown',
      multiplicity: 'unknown',
    })
  })

  it('does not expose template content as ordinary children', () => {
    const [element] = prepare('<ng-template><div></div></ng-template>').elements

    expect(element?.children).toEqual([])
    expect(element?.templateContent?.[0]?.structuralEvidence).toMatchObject({
      presence: 'unknown',
      multiplicity: 'unknown',
    })
  })

  it('does not establish relationships across special containers', () => {
    const [element] = prepare('<ng-container><div></div></ng-container>').elements

    expect(element?.identity).toBe('special')
    expect(element?.structuralEvidence?.children).toBe('unknown')
    expect(element?.children[0]?.structuralEvidence?.parent).toBe('unknown')
  })
})

describe('Angular established native structural relationships', () => {
  it.each(['native', 'ng-class'] as const)(
    'establishes native relationships within the %s compilation scope',
    (scope) => {
      const [parent] = prepare('<section><span></span><div></div></section>', scope).elements

      expect(parent?.identity).toBe('native')
      expect(parent?.structuralEvidence).toEqual({
        presence: 'established',
        multiplicity: 'single',
        parent: 'unknown',
        children: 'established',
      })

      expect(parent?.children).toHaveLength(2)

      for (const child of parent?.children ?? []) {
        expect(child.identity).toBe('native')
        expect(child.structuralEvidence).toEqual({
          presence: 'established',
          multiplicity: 'single',
          parent: 'established',
          children: 'established',
        })
      }
    },
  )

  it('establishes empty native child sequences', () => {
    const [element] = prepare('<div></div>', 'native').elements

    expect(element?.structuralEvidence?.children).toBe('established')
  })

  it('preserves ordinary text and comments within child sequences', () => {
    const [element] = prepare('<div>Text<!-- comment --><span></span></div>', 'native').elements

    expect(element?.structuralEvidence?.children).toBe('established')
  })

  it.each([
    '<div>@if (active) { <span></span> }</div>',
    '<div>@for (item of items; track item) { <span></span> }</div>',
    '<div><ng-container><span></span></ng-container></div>',
    '<div><ng-content></ng-content></div>',
    '<div><ng-template><span></span></ng-template></div>',
    '<div><custom-element></custom-element></div>',
    '<div [innerHTML]="content"></div>',
    '<div [textContent]="content"></div>',
    '<div i18n><span></span></div>',
    '<div ngNonBindable><span></span></div>',
  ])('preserves incomplete child sequences for %s', (content) => {
    const [element] = prepare(content, 'native').elements

    expect(element?.structuralEvidence?.children).toBe('unknown')
  })

  it('preserves unknown component identity within unresolved scopes', () => {
    const [element] = prepare('<section><div></div></section>', 'unknown').elements

    expect(element?.identity).toBe('unknown')
    expect(element?.children[0]?.identity).toBe('unknown')
    expect(element?.children[0]?.structuralEvidence?.parent).toBe('unknown')
  })

  it('does not use non-bindable class semantics as compilation-scope evidence', () => {
    const [element] = prepare('<section ngNonBindable><div></div></section>', 'unknown').elements

    expect(element?.children[0]?.identity).toBe('unknown')
  })

  it('preserves conditional native element presence', () => {
    const [element] = prepare('@if (active) { <div></div> }', 'native').elements

    expect(element?.identity).toBe('native')
    expect(element?.structuralEvidence?.presence).toBe('conditional')
  })

  it('preserves repeated native element multiplicity', () => {
    const [element] = prepare('@for (item of items; track item) { <div></div> }', 'native').elements

    expect(element?.identity).toBe('native')
    expect(element?.structuralEvidence?.multiplicity).toBe('repeated')
  })

  it('preserves native SVG identity and namespace', () => {
    const [element] = prepare('<svg><circle></circle></svg>', 'native').elements

    expect(element?.identity).toBe('native')
    expect(element?.namespace).toBe('http://www.w3.org/2000/svg')
    expect(element?.children[0]?.identity).toBe('native')
  })
})

describe('Angular dynamic element replacement', () => {
  it.each(['[outerHTML]', '[outerText]'])(
    'preserves uncertainty for element replacement through %s',
    (binding) => {
      const [element] = prepare('<div ' + binding + '="content"></div>', 'native').elements

      expect(element?.structuralEvidence?.presence).toBe('unknown')
      expect(element?.structuralEvidence?.multiplicity).toBe('unknown')
      expect(element?.structuralEvidence?.parent).toBe('unknown')
      expect(element?.structuralEvidence?.children).toBe('unknown')
    },
  )

  it.each(['[innerHTML]', '[textContent]', '[innerText]'])(
    'preserves host presence during content replacement through %s',
    (binding) => {
      const [element] = prepare('<div ' + binding + '="content"></div>', 'native').elements

      expect(element?.structuralEvidence?.presence).toBe('established')
      expect(element?.structuralEvidence?.children).toBe('unknown')
    },
  )
})
