import { Interpolation } from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import { extractClassInterpolation } from '../src/class-interpolation.js'
import type { ClassWhitespaceMode } from '../src/class-token.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

type ExpectedReference = readonly [
  kind: 'static' | 'possible' | 'unresolved',
  value: string,
  authored: string,
]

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
    templateSource: source,
    interpolation: correlation.expression.ast,
    source: requireValue(createAttributeValueSource(attribute, source)),
    span: requireValue(attribute.valueSpan),
  }
}

function expectReferences(
  value: string,
  expected: readonly ExpectedReference[],
  withComponent = false,
  whitespaceMode: ClassWhitespaceMode = 'css',
): void {
  const context = setup(value)
  const component: SourceLocation | undefined = withComponent
    ? context.templateSource.location(0, context.document.content.length)
    : undefined

  const references = requireValue(
    extractClassInterpolation(
      context.interpolation,
      context.source,
      context.span,
      component,
      whitespaceMode,
    ),
  )

  expect(references).toHaveLength(expected.length)

  let previousEnd = 0

  for (const [index, reference] of references.entries()) {
    const [kind, name, authored] = requireValue(expected[index])
    const { location } = reference

    expect(reference.kind).toBe(kind)
    expect(reference.kind === 'unresolved' ? reference.expression : reference.name).toBe(name)

    expect(location.uri).toBe(context.document.uri)
    expect(
      context.document.content.slice(location.range.start.offset, location.range.end.offset),
    ).toBe(authored)

    expect(location.range.start.offset).toBeGreaterThanOrEqual(previousEnd)
    expect(location.range.end.offset).toBeGreaterThan(location.range.start.offset)

    expect(reference.component).toEqual(component)

    previousEnd = location.range.end.offset
  }
}

describe('extractClassInterpolation', () => {
  describe('independent class tokens', () => {
    it.each([
      ['{{ variant }}', [['unresolved', 'variant', 'variant']]],
      [
        'card {{ variant }}',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
      [
        '{{ variant }} surface',
        [
          ['unresolved', 'variant', 'variant'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        'card {{ variant }} surface',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        'card compact {{ variant }} surface elevated',
        [
          ['static', 'card', 'card'],
          ['static', 'compact', 'compact'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'surface', 'surface'],
          ['static', 'elevated', 'elevated'],
        ],
      ],
      [
        '{{ first }} {{ second }}',
        [
          ['unresolved', 'first', 'first'],
          ['unresolved', 'second', 'second'],
        ],
      ],
      [
        '{{ first }} card {{ second }} surface',
        [
          ['unresolved', 'first', 'first'],
          ['static', 'card', 'card'],
          ['unresolved', 'second', 'second'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        'card {{ variant }} card {{ variant }}',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
    ] as const)('extracts independent tokens in %s', (value, expected) => {
      expectReferences(value, expected)
    })
  })

  describe('combined dynamic tokens', () => {
    it.each([
      'card-{{ variant }}',
      '{{ variant }}-card',
      'card{{ variant }}',
      '{{ variant }}card',
      'card-{{ variant }}-surface',
      '{{ first }}{{ second }}',
      '{{ first }}-{{ second }}',
      'card-{{ first }}-{{ second }}-surface',
      "card-{{ 'active' }}",
      "{{ 'active' }}-card",
      "{{ enabled ? 'active' : 'hidden' }}-card",
      'card-{{ first + second }}',
      'card-{{\n variant\n }}',
    ])('preserves %s as a complete unresolved token', (value) => {
      expectReferences(value, [['unresolved', value, value]])
    })

    it.each([
      [
        'card{{ variant }} surface',
        [
          ['unresolved', 'card{{ variant }}', 'card{{ variant }}'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        'card {{ variant }}-surface',
        [
          ['static', 'card', 'card'],
          ['unresolved', '{{ variant }}-surface', '{{ variant }}-surface'],
        ],
      ],
      [
        'card {{ first }}-{{ second }} surface',
        [
          ['static', 'card', 'card'],
          ['unresolved', '{{ first }}-{{ second }}', '{{ first }}-{{ second }}'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        'card-{{ first }} {{ second }} surface',
        [
          ['unresolved', 'card-{{ first }}', 'card-{{ first }}'],
          ['unresolved', 'second', 'second'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        '{{ first }}-{{ second }} {{ third }}',
        [
          ['unresolved', '{{ first }}-{{ second }}', '{{ first }}-{{ second }}'],
          ['unresolved', 'third', 'third'],
        ],
      ],
    ] as const)('preserves token boundaries in %s', (value, expected) => {
      expectReferences(value, expected)
    })
  })

  describe('statically analyzable expressions', () => {
    it.each([
      ["{{ 'card' }}", [['static', 'card', 'card']]],
      [
        "card {{ 'surface' }}",
        [
          ['static', 'card', 'card'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        "{{ 'card surface' }}",
        [
          ['static', 'card', 'card'],
          ['static', 'surface', 'surface'],
        ],
      ],
      ["{{ ('card') }}", [['static', 'card', 'card']]],
      ['{{ `card` }}', [['static', 'card', 'card']]],
      [
        "{{ enabled ? 'active' : 'hidden' }}",
        [
          ['possible', 'active', 'active'],
          ['possible', 'hidden', 'hidden'],
        ],
      ],
      [
        "card {{ enabled ? 'active' : 'hidden' }} surface",
        [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
          ['possible', 'hidden', 'hidden'],
          ['static', 'surface', 'surface'],
        ],
      ],
      [
        "{{ enabled && 'active' }}",
        [
          ['unresolved', 'enabled', 'enabled'],
          ['possible', 'active', 'active'],
        ],
      ],
      [
        "{{ variant || 'default' }}",
        [
          ['unresolved', 'variant', 'variant'],
          ['possible', 'default', 'default'],
        ],
      ],
      [
        "{{ variant ?? 'default' }}",
        [
          ['unresolved', 'variant', 'variant'],
          ['possible', 'default', 'default'],
        ],
      ],
      ["{{ '' }}", []],
      ["{{ '   ' }}", []],
      [
        "card {{ '' }} surface",
        [
          ['static', 'card', 'card'],
          ['static', 'surface', 'surface'],
        ],
      ],
    ] as const)('extracts expression evidence in %s', (value, expected) => {
      expectReferences(value, expected)
    })
  })

  describe('composed expression values', () => {
    it.each([
      ["{{ 'card-' + 'active' }}", [['static', 'card-active', "card-' + 'active"]]],
      ["{{ `card-${'active'}` }}", [['static', 'card-active', "card-${'active"]]],
      ['{{ `card-${variant}` }}', [['unresolved', 'variant', 'variant']]],
      [
        'surface {{ `card ${variant} active` }}',
        [
          ['static', 'surface', 'surface'],
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        "{{ enabled ? 'card-' + 'active' : 'hidden' }}",
        [
          ['possible', 'card-active', "card-' + 'active"],
          ['possible', 'hidden', 'hidden'],
        ],
      ],
      [
        "prefix-{{ 'card-' + 'active' }}",
        [['unresolved', "prefix-{{ 'card-' + 'active' }}", "prefix-{{ 'card-' + 'active' }}"]],
      ],
    ] as const)('extracts composition evidence in %s', (value, expected) => {
      expectReferences(value, expected)
    })
  })

  describe('unsupported expression values', () => {
    it.each([
      "['card', 'surface']",
      '{ active: enabled }',
      'true',
      'false',
      'null',
      'undefined',
      '42',
      'getClasses()',
      'classes | transform',
      'first + second',
    ])('preserves %s as unresolved', (expression) => {
      expectReferences(`{{ ${expression} }}`, [['unresolved', expression, expression]])
    })
  })

  describe('whitespace boundaries', () => {
    it.each([' ', '\t', '\n', '\r', '\f', '\r\n'])('recognizes HTML whitespace %j', (separator) => {
      expectReferences(`card${separator}{{ variant }}${separator}surface`, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('does not split on non-breaking spaces', () => {
      const value = 'card\u00a0{{ variant }}'

      expectReferences(value, [['unresolved', value, value]])
    })

    it('ignores leading and trailing HTML whitespace', () => {
      expectReferences('  card  {{ variant }}  surface  ', [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })
  })

  describe('Angular whitespace mode', () => {
    it.each(['\u00a0', '\u1680', '\u2003', '\u202f', '\u3000', '\ufeff'])(
      'recognizes directive whitespace %j',
      (separator) => {
        expectReferences(
          `card${separator}{{ variant }}${separator}surface`,
          [
            ['static', 'card', 'card'],
            ['unresolved', 'variant', 'variant'],
            ['static', 'surface', 'surface'],
          ],
          false,
          'angular',
        )
      },
    )

    it('maps entity-encoded directive whitespace', () => {
      expectReferences(
        'card&#160;{{ variant }}&#8195;surface',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'surface', 'surface'],
        ],
        false,
        'angular',
      )
    })

    it.each([
      "{{ 'card\\u00a0active' }}",
      "{{ 'card&#160;active' }}",
      "{{ 'card' + '\\u00a0active' }}",
      "{{ `card\\u00a0${'active'}` }}",
    ])('propagates whitespace semantics into %j', (value) => {
      expectReferences(
        value,
        [
          ['static', 'card', 'card'],
          ['static', 'active', 'active'],
        ],
        false,
        'angular',
      )
    })

    it('preserves possible references and component ownership', () => {
      expectReferences(
        "card\u00a0{{ enabled ? 'active\\u00a0selected' : 'hidden' }}",
        [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
          ['possible', 'selected', 'selected'],
          ['possible', 'hidden', 'hidden'],
        ],
        true,
        'angular',
      )
    })

    it('preserves unresolved combined tokens', () => {
      expectReferences(
        'card-{{ variant }}\u00a0surface',
        [
          ['unresolved', 'card-{{ variant }}', 'card-{{ variant }}'],
          ['static', 'surface', 'surface'],
        ],
        false,
        'angular',
      )
    })

    it('preserves independent composed expression boundaries', () => {
      expectReferences(
        "{{ 'card\\u00a0' + variant }}",
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
        false,
        'angular',
      )
    })

    it('preserves repeated occurrences and UTF-16 offsets', () => {
      expectReferences(
        '🎨card\u00a0{{ variant }}\u2003🎨card',
        [
          ['static', '🎨card', '🎨card'],
          ['unresolved', 'variant', 'variant'],
          ['static', '🎨card', '🎨card'],
        ],
        true,
        'angular',
      )
    })

    it('preserves non-whitespace characters', () => {
      expectReferences(
        'card\u200bactive\u00a0{{ variant }}',
        [
          ['static', 'card\u200bactive', 'card\u200bactive'],
          ['unresolved', 'variant', 'variant'],
        ],
        false,
        'angular',
      )
    })

    it('preserves default CSS expression tokenization', () => {
      expectReferences("{{ 'card\\u00a0active' }}", [
        ['static', 'card\u00a0active', 'card\\u00a0active'],
      ])
    })
  })

  describe('authored source mapping', () => {
    it('maps entity-encoded token separators', () => {
      expectReferences('card&#32;{{ variant }}&#32;surface', [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('maps entity-encoded static class names', () => {
      expectReferences('a&amp;b {{ variant }}', [
        ['static', 'a&b', 'a&amp;b'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('preserves entity spelling in unresolved expressions', () => {
      expectReferences('{{ v&#97;riant }}', [['unresolved', 'v&#97;riant', 'v&#97;riant']])
    })

    it('maps entity-encoded string literal content', () => {
      expectReferences("{{ 'a&amp;b' }}", [['static', 'a&b', 'a&amp;b']])
    })

    it('maps encoded interpolation delimiters', () => {
      expectReferences('card &#123;&#123; variant &#125;&#125; surface', [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves encoded delimiters in combined tokens', () => {
      const value = 'card-&#123;&#123; variant &#125;&#125;'

      expectReferences(value, [['unresolved', value, value]])
    })

    it('preserves UTF-16 offsets', () => {
      expectReferences('😀 {{ variant }} surface', [
        ['static', '😀', '😀'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves component ownership for all reference kinds', () => {
      expectReferences(
        "card {{ enabled ? 'active' : 'hidden' }} prefix-{{ variant }}",
        [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
          ['possible', 'hidden', 'hidden'],
          ['unresolved', 'prefix-{{ variant }}', 'prefix-{{ variant }}'],
        ],
        true,
      )
    })
  })

  describe('inconsistent source evidence', () => {
    it('rejects source incompatible with the interpolation AST', () => {
      const context = setup('card {{ variant }}')

      expect(
        extractClassInterpolation(
          context.interpolation,
          { ...context.source, value: 'different {{ variant }}' },
          context.span,
        ),
      ).toBeUndefined()
    })
  })
})
