import { ASTWithSource, BindingType, HtmlParser, parseTemplate } from '@angular/compiler'
import type { TmplAstBoundAttribute } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import type { AngularAttributeBindingIndex } from '../src/binding-index.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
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

  const attributes = collectAuthoredElements(authored.rootNodes).flatMap(
    ({ element }) => element.attrs,
  )

  const index = createBindingIndex(transformed.nodes)

  return { attributes, index, transformed }
}

function fixture(content: string, name: string) {
  const parsed = parse(content)

  const attribute = requireValue(parsed.attributes.find((attribute) => attribute.name === name))

  return {
    ...parsed,
    attribute,
    candidates: parsed.index.get(attribute.sourceSpan),
  }
}

function candidateIndex(
  candidates: readonly TmplAstBoundAttribute[],
): AngularAttributeBindingIndex {
  return {
    get() {
      return candidates
    },
  }
}

describe('correlateBinding', () => {
  it.each([
    ['<div class="card"></div>', 'class'],
    ['<div id="card"></div>', 'id'],
    ['<button (click)="activate()"></button>', '(click)'],
    ['<div *ngIf="visible"></div>', '*ngIf'],
  ])('returns missing for %s', (content, name) => {
    const { attribute, index } = fixture(content, name)

    expect(correlateBinding(attribute, index)).toEqual({
      status: 'missing',
    })
  })

  it('returns missing when the index is empty', () => {
    const { attribute } = fixture('<div [class.active]="active"></div>', '[class.active]')

    expect(correlateBinding(attribute, createBindingIndex([]))).toEqual({
      status: 'missing',
    })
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
    ['[style.width.px]', 'width', BindingType.Style],
    ['[(ngModel)]', 'ngModel', BindingType.TwoWay],
  ] as const)('resolves %s', (authoredName, transformedName, type) => {
    const { attribute, index, candidates } = fixture(
      `<div ${authoredName}="value"></div>`,
      authoredName,
    )

    const result = correlateBinding(attribute, index)

    expect(result.status).toBe('resolved')

    if (result.status !== 'resolved') {
      throw new Error('Expected resolved binding')
    }

    expect(result.binding).toBe(candidates[0])
    expect(result.binding.name).toBe(transformedName)
    expect(result.binding.type).toBe(type)
    expect(result.expression).toBe(result.binding.value)
    expect(result.expression).toBeInstanceOf(ASTWithSource)
    expect(result.expression.source).toBe('value')
    expect(result.expression.errors).toEqual([])
  })

  it.each([
    ['class', 'card {{ variant }}'],
    ['ngClass', '{{ classes }}'],
    ['[class]', "'card surface'"],
    ['[class]', '  classes  '],
    ['[class]', ''],
  ])('preserves the expression source for %s=%j', (name, value) => {
    const { attribute, index } = fixture(`<div ${name}="${value}"></div>`, name)

    const result = correlateBinding(attribute, index)

    if (result.status !== 'resolved') {
      throw new Error('Expected resolved binding')
    }

    expect(result.expression.source).toBe(value)
  })

  it('correlates decoded HTML attribute values', () => {
    const { attribute, index } = fixture(
      '<div [class]="&quot;card&#32;surface&quot;"></div>',
      '[class]',
    )

    const result = correlateBinding(attribute, index)

    if (result.status !== 'resolved') {
      throw new Error('Expected resolved binding')
    }

    expect(attribute.value).toBe('"card surface"')
    expect(result.expression.source).toBe(attribute.value)
  })

  it('correlates explicitly empty bindings', () => {
    const { attribute, index } = fixture('<div [class.active]=""></div>', '[class.active]')

    const result = correlateBinding(attribute, index)

    if (result.status !== 'resolved') {
      throw new Error('Expected resolved binding')
    }

    expect(result.expression.source).toBe('')
    expect(attribute.valueSpan).toBeDefined()
  })

  it('correlates valueless bindings without inventing a value span', () => {
    const { attribute, index } = fixture('<div [class.active]></div>', '[class.active]')

    const result = correlateBinding(attribute, index)

    if (result.status !== 'resolved') {
      throw new Error('Expected resolved binding')
    }

    expect(result.expression.source).toBe('')
    expect(attribute.valueSpan == null).toBe(true)
    expect(result.binding.valueSpan == null).toBe(true)
  })
})

describe('binding candidate identity', () => {
  it.each(['*ngIf="visible"', '*ngFor="let item of items"'])(
    'resolves synthetic duplicates from %s once',
    (directive) => {
      const { attribute, index, candidates } = fixture(
        `<div ${directive} [class.active]="active"></div>`,
        '[class.active]',
      )

      expect(candidates).toHaveLength(2)
      expect(candidates[0]).toBe(candidates[1])

      const result = correlateBinding(attribute, index)

      if (result.status !== 'resolved') {
        throw new Error('Expected resolved binding')
      }

      expect(result.binding).toBe(candidates[0])
    },
  )

  it('accepts multiple references to the same binding object', () => {
    const { attribute, candidates } = fixture(
      '<div [class.active]="active"></div>',
      '[class.active]',
    )

    const binding = requireValue(candidates[0])

    const repeated = Object.freeze([binding, binding, binding])

    const result = correlateBinding(attribute, candidateIndex(repeated))

    expect(result).toEqual({
      status: 'resolved',
      binding,
      expression: binding.value,
    })
  })

  it('rejects distinct candidates with identical authored expressions', () => {
    const content = '<div [class.active]="active"></div>'

    const first = fixture(content, '[class.active]')
    const second = fixture(content, '[class.active]')

    const firstBinding = requireValue(first.candidates[0])
    const secondBinding = requireValue(second.candidates[0])

    expect(firstBinding).not.toBe(secondBinding)

    expect(
      correlateBinding(first.attribute, candidateIndex([firstBinding, secondBinding])),
    ).toEqual({
      status: 'unresolved',
      reason: 'ambiguous-candidates',
    })
  })

  it('rejects distinct candidates with different expressions', () => {
    const first = fixture('<div [class.active]="first"></div>', '[class.active]')

    const second = fixture('<div [class.active]="other"></div>', '[class.active]')

    expect(
      correlateBinding(
        first.attribute,
        candidateIndex([requireValue(first.candidates[0]), requireValue(second.candidates[0])]),
      ),
    ).toEqual({
      status: 'unresolved',
      reason: 'ambiguous-candidates',
    })
  })

  it('correlates duplicate authored attributes independently', () => {
    const { attributes, index } = parse(
      '<div [class.active]="first" [class.active]="second"></div>',
    )

    const results = attributes.map((attribute) => correlateBinding(attribute, index))

    expect(results).toHaveLength(2)

    expect(
      results.map((result) =>
        result.status === 'resolved' ? result.expression.source : undefined,
      ),
    ).toEqual(['first', 'second'])
  })
})

describe('binding expression validation', () => {
  it('rejects an unsupported expression representation', () => {
    const { attribute, candidates } = fixture(
      '<div [class.active]="active"></div>',
      '[class.active]',
    )

    const binding = requireValue(candidates[0])
    const expression = binding.value

    if (!(expression instanceof ASTWithSource)) {
      throw new Error('Expected wrapped Angular expression')
    }

    const unsupported: TmplAstBoundAttribute = {
      ...binding,
      value: expression.ast,
      visit: binding.visit.bind(binding),
    }

    expect(correlateBinding(attribute, candidateIndex([unsupported]))).toEqual({
      status: 'unresolved',
      reason: 'unsupported-expression',
    })
  })

  it('rejects malformed expressions', () => {
    const { attribute, index } = fixture('<div [class.active]="("></div>', '[class.active]')

    expect(correlateBinding(attribute, index)).toEqual({
      status: 'unresolved',
      reason: 'malformed-expression',
    })
  })

  it('rejects malformed synthetic duplicate expressions', () => {
    const { attribute, index, candidates } = fixture(
      '<div *ngIf="visible" [class.active]="("></div>',
      '[class.active]',
    )

    expect(candidates).toHaveLength(2)
    expect(candidates[0]).toBe(candidates[1])

    expect(correlateBinding(attribute, index)).toEqual({
      status: 'unresolved',
      reason: 'malformed-expression',
    })
  })

  it('rejects mismatched expression sources', () => {
    const first = fixture('<div [class.active]="first"></div>', '[class.active]')

    const second = fixture('<div [class.active]="other"></div>', '[class.active]')

    expect(correlateBinding(first.attribute, candidateIndex(second.candidates))).toEqual({
      status: 'unresolved',
      reason: 'expression-source-mismatch',
    })
  })

  it('does not normalize whitespace when comparing sources', () => {
    const first = fixture('<div [class.active]=" active"></div>', '[class.active]')

    const second = fixture('<div [class.active]="active "></div>', '[class.active]')

    expect(correlateBinding(first.attribute, candidateIndex(second.candidates))).toEqual({
      status: 'unresolved',
      reason: 'expression-source-mismatch',
    })
  })
})

describe('binding correlation traversal boundaries', () => {
  it('resolves bindings inside control-flow blocks', () => {
    const { attribute, index } = fixture(
      '@if (visible) { <div [class.active]="active"></div> }',
      '[class.active]',
    )

    expect(correlateBinding(attribute, index).status).toBe('resolved')
  })

  it('resolves bindings on a non-bindable host', () => {
    const { attribute, index } = fixture(
      '<div ngNonBindable [class.active]="active"></div>',
      '[class.active]',
    )

    expect(correlateBinding(attribute, index).status).toBe('resolved')
  })

  it('returns missing for non-bindable descendants', () => {
    const { attribute, index } = fixture(
      '<section ngNonBindable><div [class.active]="active"></div></section>',
      '[class.active]',
    )

    expect(correlateBinding(attribute, index)).toEqual({
      status: 'missing',
    })
  })

  it('returns missing for unavailable ICU expressions', () => {
    const { attribute, index } = fixture(
      '<section>{count, plural, other {<div [class.active]="active"></div>}}</section>',
      '[class.active]',
    )

    expect(correlateBinding(attribute, index)).toEqual({
      status: 'missing',
    })
  })
})
