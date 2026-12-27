import { Interpolation } from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import {
  extractInterpolationFragments,
  type AngularInterpolationFragment,
} from '../src/interpolation-fragments.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

function requireValue<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('Expected value')
  }

  return value
}

function setup(value: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div class="${value}"></div>`,
  }

  const source = createExternalTemplateSource(document)
  const parsed = parseAngularTemplate(source)
  const elements = collectAuthoredElements(requireValue(parsed.authored).rootNodes)
  const attribute = requireValue(requireValue(elements[0]).element.attrs[0])
  const index = createBindingIndex(requireValue(parsed.transformed).nodes)
  const correlation = correlateBinding(attribute, index)

  if (correlation.status !== 'resolved' || !(correlation.expression.ast instanceof Interpolation)) {
    throw new Error('Expected resolved interpolation')
  }

  return {
    document,
    interpolation: correlation.expression.ast,
    source: requireValue(createAttributeValueSource(attribute, source)),
    span: requireValue(attribute.valueSpan),
  }
}

function extract(value: string) {
  const context = setup(value)

  return requireValue(
    extractInterpolationFragments(context.interpolation, context.source, context.span),
  )
}

function summarize(fragments: readonly AngularInterpolationFragment[]) {
  return fragments.map((fragment) => [fragment.kind, fragment.source.value])
}

describe('extractInterpolationFragments', () => {
  describe('fragment boundaries', () => {
    it('preserves ordered static and expression fragments', () => {
      const fragments = extract('card {{ variant }} surface')

      expect(summarize(fragments)).toEqual([
        ['static', 'card '],
        ['expression', ' variant '],
        ['static', ' surface'],
      ])

      expect(fragments.map(({ start, end }) => [start, end])).toEqual([
        [0, 5],
        [5, 18],
        [18, 26],
      ])
    })

    it.each([
      ['{{ variant }}', ['', ' variant ', '']],
      ['card-{{ variant }}', ['card-', ' variant ', '']],
      ['{{ variant }}-card', ['', ' variant ', '-card']],
      ['{{ first }}{{ second }}', ['', ' first ', '', ' second ', '']],
      ['{{ first }} {{ second }}', ['', ' first ', ' ', ' second ', '']],
      ['{{ first }}-{{ second }}', ['', ' first ', '-', ' second ', '']],
      ['{{variant}}', ['', 'variant', '']],
      ['{{   variant   }}', ['', '   variant   ', '']],
      ['  card  {{ variant }}  surface  ', ['  card  ', ' variant ', '  surface  ']],
      ['card\n{{ variant }}\nsurface', ['card\n', ' variant ', '\nsurface']],
      ['😀 {{ variant }}', ['😀 ', ' variant ', '']],
    ] as const)('preserves fragments in %s', (value, expected) => {
      const fragments = extract(value)

      expect(fragments.map((fragment) => fragment.source.value)).toEqual(expected)

      expect(fragments.map((fragment) => fragment.kind)).toEqual(
        expected.map((_, index) => (index % 2 === 0 ? 'static' : 'expression')),
      )
    })
  })

  describe('independent expression parsing', () => {
    it.each([
      ['variant', 'PropertyRead'],
      ["'surface'", 'LiteralPrimitive'],
      ["enabled ? 'active' : 'hidden'", 'Conditional'],
      ['getClasses()', 'Call'],
      ['first && second', 'Binary'],
      ['first || second', 'Binary'],
      ['first ?? second', 'Binary'],
      ['(variant)', 'ParenthesizedExpression'],
      ["['card', 'surface']", 'LiteralArray'],
      ['{ active: enabled }', 'LiteralMap'],
      ['classes | transform', 'BindingPipe'],
      ["'a}}b'", 'LiteralPrimitive'],
      ["'a{{b'", 'LiteralPrimitive'],
    ])('parses %s as %s', (expression, expectedType) => {
      const fragments = extract(`card {{ ${expression} }}`)
      const fragment = requireValue(fragments[1])

      expect(fragment.kind).toBe('expression')

      if (fragment.kind !== 'expression') {
        throw new Error('Expected expression fragment')
      }

      expect(fragment.expression.constructor.name).toBe(expectedType)

      const { start, end } = fragment.expression.span

      expect(fragment.source.value.slice(start, end)).toBe(expression)
      expect(fragment.source.read(start, end)).toBe(expression)
    })
  })

  describe('authored source mapping', () => {
    it.each([
      ['card&#32;{{ variant }}&#32;surface', 'variant', 'variant'],
      ['a&amp;b {{ variant }}', 'variant', 'variant'],
      ['card {{ first &amp;&amp; second }}', 'first && second', 'first &amp;&amp; second'],
      ['😀 {{ variant }}', 'variant', 'variant'],
      ['card\n{{ variant }}\nsurface', 'variant', 'variant'],
      ['card {{ v&#97;riant }}', 'variant', 'v&#97;riant'],
    ])('maps expression locations in %s', (value, decoded, authored) => {
      const context = setup(value)
      const fragments = requireValue(
        extractInterpolationFragments(context.interpolation, context.source, context.span),
      )
      const fragment = requireValue(fragments[1])

      if (fragment.kind !== 'expression') {
        throw new Error('Expected expression fragment')
      }

      const { start, end } = fragment.expression.span
      const location = fragment.source.location(start, end)

      expect(fragment.source.value.slice(start, end)).toBe(decoded)
      expect(fragment.source.read(start, end)).toBe(authored)
      expect(location.uri).toBe(context.document.uri)
      expect(
        context.document.content.slice(location.range.start.offset, location.range.end.offset),
      ).toBe(authored)
    })

    it('preserves authored static fragment spelling', () => {
      const fragments = extract('a&amp;b&#32;{{ variant }}&#32;surface')
      const first = requireValue(fragments[0])
      const last = requireValue(fragments[2])

      expect(first.source.value).toBe('a&b ')
      expect(first.source.read(0, 4)).toBe('a&amp;b&#32;')
      expect(last.source.value).toBe(' surface')
      expect(last.source.read(0, 8)).toBe('&#32;surface')
    })

    it('maps complete interpolation ranges', () => {
      const context = setup('card&#32;{{ variant }} surface')
      const fragments = requireValue(
        extractInterpolationFragments(context.interpolation, context.source, context.span),
      )
      const fragment = requireValue(fragments[1])

      expect(context.source.read(fragment.start, fragment.end)).toBe('{{ variant }}')
    })
  })

  describe('inconsistent parser evidence', () => {
    it.each([
      'card',
      '',
      'card {{ variant',
      'card {{ }}',
      'card {{ variant + }}',
      'card {{ first }} {{ second }}',
      'different {{ variant }}',
      'card {{ variant }} surface',
    ])('rejects incompatible source %s', (value) => {
      const context = setup('card {{ variant }}')

      expect(
        extractInterpolationFragments(
          context.interpolation,
          { ...context.source, value },
          context.span,
        ),
      ).toBeUndefined()
    })
  })
})

describe('encoded interpolation delimiters', () => {
  it.each([
    ['&#123;&#123; variant &#125;&#125;', '{{ variant }}'],
    ['&#x7b;&#x7b; variant &#x7d;&#x7d;', '{{ variant }}'],
    ['&#123;{ variant }&#125;', '{{ variant }}'],
  ])('preserves authored delimiters in %s', (authored, decoded) => {
    const context = setup(`card ${authored} surface`)
    const fragments = requireValue(
      extractInterpolationFragments(context.interpolation, context.source, context.span),
    )

    expect(summarize(fragments)).toEqual([
      ['static', 'card '],
      ['expression', ' variant '],
      ['static', ' surface'],
    ])

    const fragment = requireValue(fragments[1])

    if (fragment.kind !== 'expression') {
      throw new Error('Expected expression fragment')
    }

    expect(context.source.value.slice(fragment.start, fragment.end)).toBe(decoded)

    expect(context.source.read(fragment.start, fragment.end)).toBe(authored)

    const location = context.source.location(fragment.start, fragment.end)

    expect(
      context.document.content.slice(location.range.start.offset, location.range.end.offset),
    ).toBe(authored)

    const { start, end } = fragment.expression.span

    expect(fragment.source.read(start, end)).toBe('variant')
  })
})
