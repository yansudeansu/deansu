import {
  ASTWithSource,
  BindingType,
  createCssSelectorFromNode,
  CssSelector,
  SelectorMatcher,
  HtmlParser,
  parseTemplate,
  TmplAstRecursiveVisitor,
  tmplAstVisitAll,
  type TmplAstBoundAttribute,
} from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) {
    throw new Error('Expected a defined value')
  }

  return value
}

function parse(content: string) {
  const uri = 'file:///card.component.html'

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
  const attributes = elements.flatMap(({ element }) => element.attrs)
  const index = createBindingIndex(transformed.nodes)

  return {
    authored,
    transformed,
    elements,
    attributes,
    index,
  }
}

function candidates(content: string, name: string) {
  const parsed = parse(content)

  const attribute = parsed.attributes.find((attribute) => attribute.name === name)

  if (attribute === undefined) {
    throw new Error(`Expected authored attribute: ${name}`)
  }

  return parsed.index.get(attribute.sourceSpan)
}

function expression(binding: TmplAstBoundAttribute) {
  expect(binding.value).toBeInstanceOf(ASTWithSource)

  return (binding.value as ASTWithSource).source
}

describe('createBindingIndex', () => {
  it('returns no candidates for an empty transformed template', () => {
    const { attributes } = parse('<div class="card"></div>')
    const attribute = requireValue(attributes[0])

    expect(createBindingIndex([]).get(attribute.sourceSpan)).toEqual([])
  })

  it('returns no candidates for static attributes', () => {
    expect(candidates('<div class="card"></div>', 'class')).toEqual([])
  })

  it('returns no candidates for unrelated static attributes', () => {
    expect(candidates('<div id="card" [class.active]="active"></div>', 'id')).toEqual([])
  })

  it('returns no candidates for event bindings', () => {
    expect(candidates('<button (click)="activate()"></button>', '(click)')).toEqual([])
  })

  it.each([
    ['[class.active]', 'active', BindingType.Class],
    ['[class]', 'class', BindingType.Property],
    ['[attr.class]', 'class', BindingType.Attribute],
    ['[ngClass]', 'ngClass', BindingType.Property],
    ['bind-class', 'class', BindingType.Property],
    ['bind-class.active', 'active', BindingType.Class],
    ['bind-ngClass', 'ngClass', BindingType.Property],
    ['[title]', 'title', BindingType.Property],
    ['[style.color]', 'color', BindingType.Style],
  ] as const)('indexes %s by its complete authored span', (authoredName, transformedName, type) => {
    const bindings = candidates(`<div ${authoredName}="value"></div>`, authoredName)

    expect(bindings).toHaveLength(1)
    expect(bindings[0]?.name).toBe(transformedName)
    expect(bindings[0]?.type).toBe(type)
    expect(expression(requireValue(bindings[0]))).toBe('value')
  })

  it('indexes two-way bindings', () => {
    const bindings = candidates('<input [(ngModel)]="value">', '[(ngModel)]')

    expect(bindings).toHaveLength(1)
    expect(bindings[0]?.name).toBe('ngModel')
    expect(bindings[0]?.type).toBe(BindingType.TwoWay)
  })

  it('indexes class interpolation', () => {
    const bindings = candidates('<div class="card {{ variant }}"></div>', 'class')

    expect(bindings).toHaveLength(1)
    expect(expression(requireValue(bindings[0]))).toBe('card {{ variant }}')
  })

  it('indexes directive interpolation', () => {
    const bindings = candidates('<div ngClass="{{ classes }}"></div>', 'ngClass')

    expect(bindings).toHaveLength(1)
    expect(expression(requireValue(bindings[0]))).toBe('{{ classes }}')
  })

  it('preserves decoded expression sources', () => {
    const bindings = candidates('<div [class]="&quot;card&#32;surface&quot;"></div>', '[class]')

    expect(bindings).toHaveLength(1)
    expect(expression(requireValue(bindings[0]))).toBe('"card surface"')
  })

  it('preserves surrounding expression whitespace', () => {
    const bindings = candidates('<div [class] = "  classes  "></div>', '[class]')

    expect(bindings).toHaveLength(1)
    expect(expression(requireValue(bindings[0]))).toBe('  classes  ')
  })

  it('preserves empty expressions', () => {
    const bindings = candidates('<div [class.active]=""></div>', '[class.active]')

    expect(bindings).toHaveLength(1)
    expect(expression(requireValue(bindings[0]))).toBe('')
  })

  it('preserves malformed expression candidates', () => {
    const bindings = candidates('<div [class.active]="("></div>', '[class.active]')

    expect(bindings).toHaveLength(1)

    const value = bindings[0]?.value

    expect(value).toBeInstanceOf(ASTWithSource)
    expect((value as ASTWithSource).errors.length).toBeGreaterThan(0)
  })

  it('preserves original transformed node identity', () => {
    const parsed = parse('<div [class.active]="active"></div>')

    const visited: TmplAstBoundAttribute[] = []

    class Visitor extends TmplAstRecursiveVisitor {
      override visitBoundAttribute(attribute: TmplAstBoundAttribute): void {
        visited.push(attribute)
      }
    }

    tmplAstVisitAll(new Visitor(), parsed.transformed.nodes)

    const attribute = requireValue(parsed.attributes[0])
    const bindings = parsed.index.get(attribute.sourceSpan)

    expect(bindings).toHaveLength(1)
    expect(bindings[0]).toBe(visited[0])
  })

  it('does not mutate the transformed root node collection', () => {
    const { transformed } = parse('<div [class.active]="active"></div>')

    const nodes = Object.freeze([...transformed.nodes])

    createBindingIndex(nodes)

    expect(nodes).toEqual(transformed.nodes)
  })

  it('keeps independently created indexes isolated', () => {
    const first = parse('<div [class]="first"></div>')
    const second = parse('<div [class]="other"></div>')

    const firstSpan = requireValue(first.attributes[0]).sourceSpan
    const secondSpan = requireValue(second.attributes[0]).sourceSpan

    expect(firstSpan.start.offset).toBe(secondSpan.start.offset)
    expect(firstSpan.end.offset).toBe(secondSpan.end.offset)

    expect(expression(requireValue(first.index.get(firstSpan)[0]))).toBe('first')

    expect(expression(requireValue(second.index.get(secondSpan)[0]))).toBe('other')
  })
})

describe('binding index source-span identity', () => {
  it('distinguishes duplicate authored attributes', () => {
    const { attributes, index } = parse(
      '<div [class.active]="first" [class.active]="second"></div>',
    )

    expect(attributes).toHaveLength(2)

    const first = index.get(requireValue(attributes[0]).sourceSpan)
    const second = index.get(requireValue(attributes[1]).sourceSpan)

    expect(first).toHaveLength(1)
    expect(second).toHaveLength(1)
    expect(expression(requireValue(first[0]))).toBe('first')
    expect(expression(requireValue(second[0]))).toBe('second')
  })

  it('distinguishes identical bindings on different elements', () => {
    const { attributes, index } = parse(
      '<div [class.active]="active"></div><span [class.active]="active"></span>',
    )

    const first = index.get(requireValue(attributes[0]).sourceSpan)
    const second = index.get(requireValue(attributes[1]).sourceSpan)

    expect(first).toHaveLength(1)
    expect(second).toHaveLength(1)
    expect(first[0]).not.toBe(second[0])
  })

  it('does not match an element span to an attribute span', () => {
    const { authored, index } = parse('<div [class.active]="active"></div>')

    expect(index.get(requireValue(authored.rootNodes[0]).sourceSpan)).toEqual([])
  })

  it('does not match a transformed key span', () => {
    const { attributes, index } = parse('<div [class.active]="active"></div>')

    const binding = requireValue(index.get(requireValue(attributes[0]).sourceSpan)[0])

    expect(index.get(binding.keySpan)).toEqual([])
  })

  it('does not match a transformed value span', () => {
    const { attributes, index } = parse('<div [class.active]="active"></div>')

    const binding = requireValue(index.get(requireValue(attributes[0]).sourceSpan)[0])

    expect(binding.valueSpan).toBeDefined()
    expect(index.get(requireValue(binding.valueSpan))).toEqual([])
  })
})

describe('binding index template traversal', () => {
  it.each(['*ngIf="visible"', '*ngFor="let item of items"'])(
    'preserves duplicate candidates introduced by %s',
    (directive) => {
      const bindings = candidates(
        `<div ${directive} [class.active]="active"></div>`,
        '[class.active]',
      )

      expect(bindings).toHaveLength(2)

      expect(bindings.map((binding) => binding.name)).toEqual(['active', 'active'])

      expect(bindings.map(expression)).toEqual(['active', 'active'])
    },
  )

  it('visits bindings in explicit Angular templates', () => {
    const bindings = candidates(
      '<ng-template><div [class.active]="active"></div></ng-template>',
      '[class.active]',
    )

    expect(bindings).toHaveLength(1)
  })

  it.each([
    [
      '@if (visible) { <div [class.active]="active"></div> } @else { <span [class.fallback]="fallback"></span> }',
      2,
    ],
    [
      '@for (item of items; track item) { <div [class.active]="item.active"></div> } @empty { <span [class.empty]="empty"></span> }',
      2,
    ],
    [
      '@switch (value) { @case (1) { <div [class.first]="first"></div> } @default { <span [class.other]="other"></span> } }',
      2,
    ],
    [
      '@defer { <div [class.ready]="ready"></div> } @placeholder { <span [class.waiting]="waiting"></span> } @loading { <span [class.loading]="loading"></span> } @error { <span [class.failed]="failed"></span> }',
      4,
    ],
  ] as const)('visits all control-flow branch bindings: %s', (content, count) => {
    const { attributes, index, transformed } = parse(content)

    expect(transformed.errors ?? []).toEqual([])
    expect(attributes).toHaveLength(count)

    for (const attribute of attributes) {
      expect(index.get(attribute.sourceSpan)).toHaveLength(1)
    }
  })

  it('indexes bindings on the non-bindable element itself', () => {
    expect(
      candidates('<div ngNonBindable [class.active]="active"></div>', '[class.active]'),
    ).toHaveLength(1)
  })

  it('does not invent bindings for non-bindable descendants', () => {
    expect(
      candidates(
        '<section ngNonBindable><div [class.active]="active"></div></section>',
        '[class.active]',
      ),
    ).toEqual([])
  })

  it('does not invent unavailable ICU binding candidates', () => {
    const content =
      '<section>{count, plural, other {<div [class.active]="active"></div>}}</section>'

    const { transformed } = parse(content)

    expect(transformed.errors ?? []).toEqual([])
    expect(candidates(content, '[class.active]')).toEqual([])
  })
})

describe('transformed element index', () => {
  it.each([
    ['<div ngClass="active"></div>', true],
    ['<div ngclass="active"></div>', false],
    ['<div NGCLASS="active"></div>', false],
    ['<div data-ngClass="active"></div>', false],
    ['<div [ngClass]="classes"></div>', true],
    ['<div bind-ngClass="classes"></div>', true],
    ['<div (ngClass)="handle()"></div>', true],
    ['<div [(ngClass)]="classes"></div>', true],
    ['<div bindon-ngClass="classes"></div>', true],
    ['<div [attr.ngClass]="classes"></div>', false],
    ['<div bind-attr.ngClass="classes"></div>', false],
    ['<div *ngClass="classes"></div>', false],
    ['<div *ngIf="enabled" ngClass="active"></div>', true],
    ['<ng-template ngClass="active"></ng-template>', true],
    ['<div ngClass="active">', true],
    ['<input ngClass="active">', true],
    ['@if (enabled) { <div ngClass="active"></div> }', true],
    ['@for (item of items; track item) { <div ngClass="active"></div> }', true],
  ] as const)('correlates compiler selector evidence for %s', (content, expected) => {
    const { elements, index } = parse(content)
    const authored = requireValue(elements[0]).element
    const candidates = index.getElements(authored)

    expect(candidates).toHaveLength(1)

    const matcher = new SelectorMatcher<boolean>()
    matcher.addSelectables(CssSelector.parse('[ngClass]'), true)

    const selector = createCssSelectorFromNode(requireValue(candidates[0]))

    const matches: boolean[] = []

    expect(
      matcher.match(selector, (_, matched) => {
        matches.push(matched)
      }),
    ).toBe(expected)

    expect(matches).toEqual(expected ? [true] : [])
  })

  it('distinguishes elements with identical authored attributes', () => {
    const { elements, index } = parse('<div ngClass="active"></div><div ngClass="active"></div>')

    const first = index.getElements(requireValue(elements[0]).element)
    const second = index.getElements(requireValue(elements[1]).element)

    expect(first).toHaveLength(1)
    expect(second).toHaveLength(1)
    expect(first[0]).not.toBe(second[0])
  })

  it('distinguishes explicit templates from their children', () => {
    const { elements, index } = parse('<ng-template ngClass="active"><div></div></ng-template>')

    const template = index.getElements(requireValue(elements[0]).element)
    const child = index.getElements(requireValue(elements[1]).element)

    expect(template).toHaveLength(1)
    expect(child).toHaveLength(1)

    expect(createCssSelectorFromNode(requireValue(template[0])).toString()).toBe(
      'ng-template[ngClass=active]',
    )

    expect(createCssSelectorFromNode(requireValue(child[0])).toString()).toBe('div')
  })

  it('preserves original transformed element identity', () => {
    const { elements, index, transformed } = parse('<div></div>')

    expect(index.getElements(requireValue(elements[0]).element)[0]).toBe(transformed.nodes[0])
  })

  it('returns no candidates when transformed evidence is unavailable', () => {
    const { elements } = parse('<div ngClass="active"></div>')

    expect(createBindingIndex([]).getElements(requireValue(elements[0]).element)).toEqual([])
  })

  it('preserves ambiguous transformed candidates', () => {
    const { elements, transformed } = parse('<div></div>')
    const index = createBindingIndex([...transformed.nodes, ...transformed.nodes])

    expect(index.getElements(requireValue(elements[0]).element)).toHaveLength(2)
  })
})
