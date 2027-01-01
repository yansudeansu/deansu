import { analyzeClassInterpolationEvidence } from '../src/class-interpolation.js'
import type { AngularInterpolationFragment } from '../src/interpolation-fragments.js'
import { readInterpolationString } from '../src/class-string-value.js'
import { Binary, Conditional, LiteralArray, LiteralMap } from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import { analyzeClassExpression, extractClassExpression } from '../src/class-expression.js'
import type { ClassWhitespaceMode } from '../src/class-token.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
  type AngularTemplateSource,
} from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function resolveExpression(source: AngularTemplateSource) {
  const parsed = parseAngularTemplate(source)

  expect(parsed.diagnostics).toEqual([])

  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const elements = collectAuthoredElements(authored.rootNodes)

  expect(elements).toHaveLength(1)

  const element = requireValue(elements[0]).element

  expect(element.attrs).toHaveLength(1)

  const attribute = requireValue(element.attrs[0])
  const correlation = correlateBinding(attribute, createBindingIndex(transformed.nodes))

  if (correlation.status !== 'resolved') {
    throw new Error('Expected resolved Angular binding')
  }

  return {
    expression: correlation.expression.ast,
    valueSource: requireValue(createAttributeValueSource(attribute, source)),
  }
}

function external(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div [class]="${expression}"></div>`,
  }

  const source = createExternalTemplateSource(document)

  return {
    document,
    source,
    ...resolveExpression(source),
  }
}

function inline(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: [
      "import { Component } from '@angular/core'",
      `@Component({ template: ${expression} })`,
      'class CardComponent {}',
    ].join('\n'),
  }

  const parsed = parseAngularDocument(document)

  expect(parsed.diagnostics).toEqual([])

  const angularSource = createAngularSource(document)
  const components = discoverComponents(requireValue(parsed.ast), angularSource)

  expect(components).toHaveLength(1)

  const analysis = analyzeComponent(requireValue(components[0]), angularSource)

  expect(analysis.diagnostics).toEqual([])

  const source = createInlineTemplateSource(document, requireValue(analysis.inlineTemplate))

  return {
    document,
    source,
    component: analysis.declaration.location,
    ...resolveExpression(source),
  }
}

type ExpectedReference = readonly [
  kind: 'static' | 'possible' | 'unresolved',
  value: string,
  authored: string,
]

function expectReferences(
  result: ReturnType<typeof external>,
  expected: readonly ExpectedReference[],
  component?: SourceLocation,
  allowCollections = false,
  whitespaceMode: ClassWhitespaceMode = 'css',
): void {
  const references = requireValue(
    extractClassExpression(
      result.expression,
      result.valueSource,
      component,
      allowCollections,
      whitespaceMode,
    ),
  )

  expect(references).toHaveLength(expected.length)

  let previousEnd = 0

  for (const [index, [kind, value, authored]] of expected.entries()) {
    const reference = requireValue(references[index])

    expect(reference.kind).toBe(kind)

    if (reference.kind === 'unresolved') {
      expect(reference.expression).toBe(value)
    } else {
      expect(reference.name).toBe(value)
    }

    expect(reference.location.uri).toBe(result.document.uri)

    const { start, end } = reference.location.range

    expect(result.document.content.slice(start.offset, end.offset)).toBe(authored)

    expect(start.offset).toBeGreaterThanOrEqual(previousEnd)

    previousEnd = end.offset

    if (component === undefined) {
      expect(reference).not.toHaveProperty('component')
    } else {
      expect(reference.component).toEqual(component)
    }
  }
}

describe('extractClassExpression', () => {
  describe('static string literals', () => {
    it.each([
      ["'card'", 'card', 'card'],
      ['&quot;card&quot;', 'card', 'card'],
      ["  'card'  ", 'card', 'card'],
      ["('card')", 'card', 'card'],
      ["(( 'card' ))", 'card', 'card'],
      [String.raw`'c\u0061rd'`, 'card', String.raw`c\u0061rd`],
      ["'🎨'", '🎨', '🎨'],
      ["'日本語'", '日本語', '日本語'],
      ["'a&amp;b'", 'a&b', 'a&amp;b'],
    ])('extracts %j', (expression, name, authored) => {
      expectReferences(external(expression), [['static', name, authored]])
    })

    it.each(["''", "' '", "'   '", String.raw`'\t\n'`])(
      'omits empty class tokens in %j',
      (expression) => {
        expectReferences(external(expression), [])
      },
    )

    it.each([
      "'card surface'",
      "'card&#32;surface'",
      String.raw`'card\nsurface'`,
      String.raw`'card\tsurface'`,
      "'  card   surface  '",
    ])('extracts multiple tokens from %j', (expression) => {
      expectReferences(external(expression), [
        ['static', 'card', 'card'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves duplicate tokens and their distinct locations', () => {
      const result = external("'card card'")

      expect(extractClassExpression(result.expression, result.valueSource)).toEqual([
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(15, 19),
        },
        {
          kind: 'static',
          name: 'card',
          location: result.source.location(20, 24),
        },
      ])
    })
  })

  describe('template literals', () => {
    it.each(['`card`', '(`card`)', '((`card`))', '  `card`  '])(
      'extracts a static template literal %j',
      (expression) => {
        expectReferences(external(expression), [['static', 'card', 'card']])
      },
    )

    it.each(['``', '` `', '`   `'])('omits empty template literal tokens in %j', (expression) => {
      expectReferences(external(expression), [])
    })

    it.each(['`card surface`', '`card&#32;surface`', '`card\\nsurface`', '`card\\tsurface`'])(
      'extracts multiple template tokens from %j',
      (expression) => {
        expectReferences(external(expression), [
          ['static', 'card', 'card'],
          ['static', 'surface', 'surface'],
        ])
      },
    )

    it('maps escaped template literal characters', () => {
      expectReferences(external('`c\\u0061rd`'), [['static', 'card', String.raw`c\u0061rd`]])
    })

    it.each([
      ['`card-${variant}`', [['unresolved', 'variant', 'variant']]],
      ['`${classes}`', [['unresolved', 'classes', 'classes']]],
      [
        '`${first} ${second}`',
        [
          ['unresolved', 'first', 'first'],
          ['unresolved', 'second', 'second'],
        ],
      ],
      ["`${'card'}`", [['static', 'card', 'card']]],
      [
        '`card ${variant}`',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
    ] satisfies [string, ExpectedReference[]][])(
      'analyzes template substitutions in %j',
      (expression, expected) => {
        expectReferences(external(expression), expected)
      },
    )
  })

  describe('conditional expressions', () => {
    it.each([
      "enabled ? 'card' : 'surface'",
      "true ? 'card' : 'surface'",
      "false ? 'card' : 'surface'",
      "(enabled ? 'card' : 'surface')",
      "enabled ? ('card') : (`surface`)",
    ])('preserves both branches as possible in %j', (expression) => {
      expectReferences(external(expression), [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })

    it('preserves an unresolved false branch', () => {
      expectReferences(external("enabled ? 'card' : fallback"), [
        ['possible', 'card', 'card'],
        ['unresolved', 'fallback', 'fallback'],
      ])
    })

    it('preserves an unresolved true branch', () => {
      expectReferences(external("enabled ? getClasses() : 'card'"), [
        ['unresolved', 'getClasses()', 'getClasses()'],
        ['possible', 'card', 'card'],
      ])
    })

    it('supports an empty branch', () => {
      expectReferences(external("enabled ? '' : 'card'"), [['possible', 'card', 'card']])
    })

    it('supports two empty branches', () => {
      expectReferences(external("enabled ? '' : ' '"), [])
    })

    it('propagates certainty through nested conditionals', () => {
      expectReferences(external("enabled ? (ready ? 'card' : 'surface') : 'hidden'"), [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('does not extract literals from the condition', () => {
      expectReferences(external("variant === 'ignored' ? 'card' : 'surface'"), [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })
  })

  describe('logical expressions', () => {
    it.each([
      "enabled && 'card'",
      "enabled &amp;&amp; 'card'",
      "enabled && ('card')",
      'enabled && `card`',
    ])('preserves the left operand in %j', (expression) => {
      expectReferences(external(expression), [
        ['unresolved', 'enabled', 'enabled'],
        ['possible', 'card', 'card'],
      ])
    })

    it('preserves authored entities in the left operand', () => {
      expectReferences(external("state&#46;active &amp;&amp; 'card'"), [
        ['unresolved', 'state&#46;active', 'state&#46;active'],
        ['possible', 'card', 'card'],
      ])
    })

    it('does not evaluate a literal left operand', () => {
      expectReferences(external("false && 'card'"), [
        ['unresolved', 'false', 'false'],
        ['possible', 'card', 'card'],
      ])
    })

    it('does not extract the left operand as a class literal', () => {
      expectReferences(external("'ignored' && 'card'"), [
        ['unresolved', "'ignored'", "'ignored'"],
        ['possible', 'card', 'card'],
      ])
    })

    it.each(['||', '??'])('preserves both literal operands of %s as possible', (operator) => {
      expectReferences(external(`'card' ${operator} 'surface'`), [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })

    it.each(['||', '??'])('preserves an unresolved left operand of %s', (operator) => {
      expectReferences(external(`classes ${operator} 'card'`), [
        ['unresolved', 'classes', 'classes'],
        ['possible', 'card', 'card'],
      ])
    })

    it.each(['||', '??'])('preserves an unresolved right operand of %s', (operator) => {
      expectReferences(external(`'card' ${operator} classes`), [
        ['possible', 'card', 'card'],
        ['unresolved', 'classes', 'classes'],
      ])
    })

    it('propagates certainty through nested logical expressions', () => {
      expectReferences(external("enabled && ('card' || 'surface')"), [
        ['unresolved', 'enabled', 'enabled'],
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })
  })

  describe('string composition', () => {
    it.each([
      ["'card-' + 'active'", [['static', 'card-active', "card-' + 'active"]]],
      [
        "'card ' + 'active'",
        [
          ['static', 'card', 'card'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        "'card ' + variant",
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
      ["'card-' + variant", [['unresolved', 'variant', 'variant']]],
      [
        "prefix + ' active'",
        [
          ['unresolved', 'prefix', 'prefix'],
          ['static', 'active', 'active'],
        ],
      ],
      ["prefix + 'active'", [['unresolved', 'prefix', 'prefix']]],
      [
        "'card-' + variant + ' active'",
        [
          ['unresolved', 'variant', 'variant'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        "'card ' + (variant + ' active')",
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        "'card ' + (first + second)",
        [
          ['static', 'card', 'card'],
          ['unresolved', '(first + second)', '(first + second)'],
        ],
      ],
      ['first + second', [['unresolved', 'first + second', 'first + second']]],
      ['1 + 2', [['unresolved', '1 + 2', '1 + 2']]],
      [
        "1 + 2 + ' card'",
        [
          ['unresolved', '1 + 2', '1 + 2'],
          ['static', 'card', 'card'],
        ],
      ],
      ["'card' - 'active'", [['unresolved', "'card' - 'active'", "'card' - 'active'"]]],
      [
        '`card ${variant} active`',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'active', 'active'],
        ],
      ],
      ["`card-${'active'}`", [['static', 'card-active', "card-${'active"]]],
      ["`card${'-' + 'active'}`", [['static', 'card-active', "card${'-' + 'active"]]],
      [
        '`${first}${second}`',
        [
          ['unresolved', 'first', 'first'],
          ['unresolved', 'second', 'second'],
        ],
      ],
      [
        '`${first}middle${second}`',
        [
          ['unresolved', 'first', 'first'],
          ['unresolved', 'second', 'second'],
        ],
      ],
      [
        '`card ${getVariant()} active`',
        [
          ['static', 'card', 'card'],
          ['unresolved', 'getVariant()', 'getVariant()'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        '`card ${42} active`',
        [
          ['static', 'card', 'card'],
          ['unresolved', '42', '42'],
          ['static', 'active', 'active'],
        ],
      ],
      [
        "selected ? 'card-' + 'active' : `card ${variant}`",
        [
          ['possible', 'card-active', "card-' + 'active"],
          ['possible', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
      [
        "enabled &amp;&amp; ('card-' + 'active')",
        [
          ['unresolved', 'enabled', 'enabled'],
          ['possible', 'card-active', "card-' + 'active"],
        ],
      ],
      ["'' + ''", []],
      ["`card${''}`", [['static', 'card', 'card']]],
      [String.raw`'c&#97;' + 'r\u0064'`, [['static', 'card', String.raw`c&#97;' + 'r\u0064`]]],
      [
        String.raw`'card\u0020' + variant`,
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ],
      ],
    ] satisfies [string, ExpectedReference[]][])(
      'analyzes composition in %j',
      (expression, expected) => {
        expectReferences(external(expression), expected)
      },
    )

    it('preserves composition through all three decoding layers', () => {
      const result = inline(
        String.raw`'<div [class]="&quot;c\\u0061&quot; + &quot;r\u0064&quot;"></div>'`,
      )

      expectReferences(
        result,
        [['static', 'card', String.raw`c\\u0061&quot; + &quot;r\u0064`]],
        result.component,
      )
    })

    it('preserves ownership for partially unresolved compositions', () => {
      const result = inline('\'<div [class]="&#96;card ${variant} active&#96;"></div>\'')

      expectReferences(
        result,
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['static', 'active', 'active'],
        ],
        result.component,
      )
    })

    it('preserves uncertainty beyond the composition depth limit', () => {
      const nested = '('.repeat(65) + "'card-'" + ')'.repeat(65)

      expectReferences(external(`${nested} + 'active'`), [['unresolved', nested, nested]])
    })
  })

  describe('unsupported expressions', () => {
    it.each([
      'classes',
      'getClasses()',
      'state.active',
      'state?.active',
      'classes | transform',
      '$any(classes)',
      'true',
      'false',
      'null',
      'undefined',
      '0',
      '42',
      '-1',
      '!enabled',
      'count &gt; 0',
      'first === second',
      "['card', 'surface']",
      '{ active: true }',
      String.raw`'c\x61rd'`,
      String.raw`'card\0surface'`,
    ])('preserves %j as unresolved', (expression) => {
      expectReferences(external(expression), [['unresolved', expression, expression]])
    })

    it('unwraps parentheses around an unsupported expression', () => {
      expectReferences(external('((classes))'), [['unresolved', 'classes', 'classes']])
    })
  })

  describe('inline templates and component ownership', () => {
    it('maps static tokens through all three decoding layers', () => {
      const result = inline(
        String.raw`'<div [class]="&quot;c\\u0061rd&#32;sur\u0066ace&quot;"></div>'`,
      )

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\\u0061rd`],
          ['static', 'surface', String.raw`sur\u0066ace`],
        ],
        result.component,
      )
    })

    it('maps template literals through all three decoding layers', () => {
      const result = inline(
        String.raw`'<div [class]="&#96;c\\u0061rd&#32;sur\u0066ace&#96;"></div>'`,
      )

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\\u0061rd`],
          ['static', 'surface', String.raw`sur\u0066ace`],
        ],
        result.component,
      )
    })

    it('preserves ownership for possible and unresolved references', () => {
      const result = inline(
        String.raw`'<div [class]="st\u0061te&#46;active &amp;&amp; &quot;card&quot;"></div>'`,
      )

      expectReferences(
        result,
        [
          ['unresolved', 'state&#46;active', String.raw`st\u0061te&#46;active`],
          ['possible', 'card', 'card'],
        ],
        result.component,
      )
    })
  })

  describe('invalid expression mappings', () => {
    it.each([
      [-1, 3],
      [0, 8],
      [3, 2],
      [0, 0],
      [0.5, 3],
      [0, 3.5],
      [Number.NaN, 3],
      [0, Number.POSITIVE_INFINITY],
    ])('rejects invalid spans [%s, %s]', (start, end) => {
      const result = external('classes')

      Object.assign(result.expression.span, { start, end })

      expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
    })

    it('rejects an empty expression', () => {
      const result = external('')

      expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
    })

    it('rejects an unmappable string literal span', () => {
      const result = external("'card'")

      Object.assign(result.expression.span, { end: 100 })

      expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
    })

    it('rejects an unmappable template literal span', () => {
      const result = external('`card`')

      Object.assign(result.expression.span, { end: 100 })

      expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
    })

    it.each(['trueExp', 'falseExp'] as const)(
      'propagates mapping failure from the conditional %s',
      (branch) => {
        const result = external("enabled ? 'card' : 'surface'")

        if (!(result.expression instanceof Conditional)) {
          throw new Error('Expected Angular conditional expression')
        }

        Object.assign(result.expression[branch].span, { end: 100 })

        expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
      },
    )

    it.each(['&&', '||', '??'])(
      'propagates mapping failure from either operand of %s',
      (operator) => {
        for (const operand of ['left', 'right'] as const) {
          const result = external(`classes ${operator} 'card'`)

          if (!(result.expression instanceof Binary)) {
            throw new Error('Expected Angular binary expression')
          }

          Object.assign(result.expression[operand].span, { end: 100 })

          expect(extractClassExpression(result.expression, result.valueSource)).toBeUndefined()
        }
      },
    )
  })

  describe('expression depth boundary', () => {
    it.each([0, 1, 32, 63])('extracts a literal inside %i parentheses', (depth) => {
      const expression = '('.repeat(depth) + "'card'" + ')'.repeat(depth)

      expectReferences(external(expression), [['static', 'card', 'card']])
    })

    it.each([64, 65, 80])('preserves uncertainty at depth %i', (depth) => {
      const expression = '('.repeat(depth) + "'card'" + ')'.repeat(depth)
      const remaining = depth - 64
      const unresolved = '('.repeat(remaining) + "'card'" + ')'.repeat(remaining)

      expectReferences(external(expression), [['unresolved', unresolved, unresolved]])
    })
  })
})

describe('extractClassExpression with collections', () => {
  function expectCollection(expression: string, expected: readonly ExpectedReference[]): void {
    expectReferences(external(expression), expected, undefined, true)
  }

  describe('collection opt-in', () => {
    it.each(['[]', '{}', "['card']", '{ active: true }'])(
      'preserves %j as unresolved when disabled',
      (expression) => {
        expectReferences(
          external(expression),
          [['unresolved', expression, expression]],
          undefined,
          false,
        )
      },
    )

    it('retains string literal support when enabled', () => {
      expectCollection("'card'", [['static', 'card', 'card']])
    })

    it('retains unresolved expression support when enabled', () => {
      expectCollection('classes', [['unresolved', 'classes', 'classes']])
    })
  })

  describe('arrays', () => {
    it.each(['[]', "['']", "[' ', '']"])('omits empty class collections in %j', (expression) => {
      expectCollection(expression, [])
    })

    it.each([
      "['card', 'surface']",
      "['card surface']",
      "['card&#32;surface']",
      "['card', `surface`]",
      "(['card', 'surface'])",
      "((['card', 'surface']))",
      "['card', ('surface')]",
    ])('extracts static tokens from %j', (expression) => {
      expectCollection(expression, [
        ['static', 'card', 'card'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves duplicate tokens', () => {
      expectCollection("['card', 'card']", [
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
      ])
    })

    it('maps escaped string entries', () => {
      expectCollection(String.raw`['c\u0061rd']`, [['static', 'card', String.raw`c\u0061rd`]])
    })

    it('preserves dynamic entries', () => {
      expectCollection("['card', variant, 'surface']", [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves spread entries', () => {
      expectCollection("['card', ...classes]", [
        ['static', 'card', 'card'],
        ['unresolved', '...classes', '...classes'],
      ])
    })

    it('does not evaluate literal spreads', () => {
      expectCollection("[...['card']]", [['unresolved', "...['card']", "...['card']"]])
    })

    it.each([
      'null',
      'undefined',
      'false',
      'true',
      '0',
      '42',
      'getClasses()',
      'classes | transform',
    ])('preserves unsupported entry %j', (entry) => {
      expectCollection(`['card', ${entry}]`, [
        ['static', 'card', 'card'],
        ['unresolved', entry, entry],
      ])
    })

    it.each(["['surface']", '{ active: true }', '[]', '{}'])(
      'does not traverse nested collection %j',
      (entry) => {
        expectCollection(`['card', ${entry}]`, [
          ['static', 'card', 'card'],
          ['unresolved', entry, entry],
        ])
      },
    )

    it('extracts composed string entries', () => {
      expectCollection("['card-' + 'active', `surface ${variant}`]", [
        ['static', 'card-active', "card-' + 'active"],
        ['static', 'surface', 'surface'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('preserves uncertainty in composed array entries', () => {
      expectCollection("['card', `card-${variant}`]", [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('does not enable nested collections through parentheses', () => {
      expectCollection("[(['card'])]", [['unresolved', "['card']", "['card']"]])
    })

    it('extracts possible tokens from conditional entries', () => {
      expectCollection("['card', enabled ? 'active' : 'hidden']", [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('does not enable collections in conditional entries', () => {
      expectCollection("[enabled ? ['card'] : { hidden: true }]", [
        ['unresolved', "['card']", "['card']"],
        ['unresolved', '{ hidden: true }', '{ hidden: true }'],
      ])
    })

    it('does not enable collections in logical entries', () => {
      expectCollection("[enabled && ['card']]", [
        ['unresolved', 'enabled', 'enabled'],
        ['unresolved', "['card']", "['card']"],
      ])
    })

    it.each(['||', '??'])('does not enable collections through %s inside entries', (operator) => {
      expectCollection(`[classes ${operator} ['card']]`, [
        ['unresolved', 'classes', 'classes'],
        ['unresolved', "['card']", "['card']"],
      ])
    })
  })

  describe('object maps', () => {
    it.each(['{}', "{ '': true }", "{ '   ': true }"])(
      'omits empty class keys in %j',
      (expression) => {
        expectCollection(expression, [])
      },
    )

    it.each(['true', '1', '42', '0.5', "'enabled'", "'false'", '(true)', '((true))'])(
      'extracts static keys for truthy value %j',
      (value) => {
        expectCollection(`{ active: ${value} }`, [['static', 'active', 'active']])
      },
    )

    it.each(['false', 'null', 'undefined', '0', "''", '(false)', '((null))'])(
      'omits keys for falsy value %j',
      (value) => {
        expectCollection(`{ active: ${value} }`, [])
      },
    )

    it.each([
      'enabled',
      'state.active',
      'isActive()',
      '!enabled',
      '!true',
      '-1',
      'true === true',
      'enabled ? true : false',
      '[]',
      '{}',
      '{ nested: true }',
      "['ignored']",
      '`enabled`',
    ])('extracts possible keys for unknown value %j', (value) => {
      expectCollection(`{ active: ${value} }`, [['possible', 'active', 'active']])
    })

    it('supports shorthand properties', () => {
      expectCollection('{ active, hidden }', [
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it.each(["{ 'card': true }", '{ &quot;card&quot;: true }', "({ 'card': true })"])(
      'extracts quoted property keys in %j',
      (expression) => {
        expectCollection(expression, [['static', 'card', 'card']])
      },
    )

    it.each([
      "{ 'card surface': enabled }",
      "{ 'card&#32;surface': enabled }",
      String.raw`{ 'card\tsurface': enabled }`,
    ])('extracts multiple class tokens from %j', (expression) => {
      expectCollection(expression, [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })

    it('maps escaped property keys', () => {
      expectCollection(String.raw`{ 'c\u0061rd': true }`, [
        ['static', 'card', String.raw`c\u0061rd`],
      ])
    })

    it('maps HTML entities inside property keys', () => {
      expectCollection("{ 'a&amp;b': true }", [['static', 'a&b', 'a&amp;b']])
    })

    it('preserves mixed certainty and authored order', () => {
      expectCollection('{ card: true, hidden: false, active: enabled, surface: true }', [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('does not extract class names from property values', () => {
      expectCollection("{ active: 'ignored' }", [['static', 'active', 'active']])
    })
  })

  describe('ambiguous object maps', () => {
    it.each([
      '{ active: true, active: false }',
      '{ active: false, active: true }',
      '{ active: true, active: true }',
      "{ active: true, 'active': false }",
      String.raw`{ active: true, 'act\u0069ve': false }`,
      '{ active: true, ...classes }',
      '{ ...classes, active: true }',
      '{ ...first, ...second }',
      '{ ...{ active: true } }',
    ])('preserves the entire object %j', (expression) => {
      expectCollection(expression, [['unresolved', expression, expression]])
    })

    it('preserves an object containing an incompatible key escape', () => {
      const expression = String.raw`{ card: true, 'c\x61rd': true }`

      expectCollection(expression, [['unresolved', expression, expression]])
    })
  })

  describe('certainty propagation', () => {
    it('propagates possible certainty to conditional arrays', () => {
      expectCollection("enabled ? ['card'] : ['surface']", [
        ['possible', 'card', 'card'],
        ['possible', 'surface', 'surface'],
      ])
    })

    it('propagates possible certainty to conditional maps', () => {
      expectCollection('enabled ? { active: true } : { hidden: true }', [
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('supports different collection types in branches', () => {
      expectCollection("enabled ? { active: true } : ['hidden']", [
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('omits falsy map entries inside uncertain branches', () => {
      expectCollection('enabled ? { active: false } : { hidden: true }', [
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('preserves unknown map values inside uncertain branches', () => {
      expectCollection('enabled ? { active: ready } : {}', [['possible', 'active', 'active']])
    })

    it('supports collections in logical right operands', () => {
      expectCollection("enabled && ['card']", [
        ['unresolved', 'enabled', 'enabled'],
        ['possible', 'card', 'card'],
      ])
    })

    it.each(['||', '??'])('propagates collection support through %s', (operator) => {
      expectCollection(`['card'] ${operator} { active: true }`, [
        ['possible', 'card', 'card'],
        ['possible', 'active', 'active'],
      ])
    })

    it('preserves ambiguous maps inside conditional branches', () => {
      expectCollection("enabled ? { ...classes } : ['card']", [
        ['unresolved', '{ ...classes }', '{ ...classes }'],
        ['possible', 'card', 'card'],
      ])
    })
  })

  describe('inline templates and ownership', () => {
    it('maps array entries through all three decoding layers', () => {
      const result = inline(
        String.raw`'<div [class]="[&quot;c\\u0061rd&#32;sur\u0066ace&quot;]"></div>'`,
      )

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\\u0061rd`],
          ['static', 'surface', String.raw`sur\u0066ace`],
        ],
        result.component,
        true,
      )
    })

    it('maps object keys through all three decoding layers', () => {
      const result = inline(
        String.raw`'<div [class]="{ &quot;c\\u0061rd&#32;sur\u0066ace&quot;: enabled }"></div>'`,
      )

      expectReferences(
        result,
        [
          ['possible', 'card', String.raw`c\\u0061rd`],
          ['possible', 'surface', String.raw`sur\u0066ace`],
        ],
        result.component,
        true,
      )
    })

    it('preserves ownership of unresolved array entries', () => {
      const result = inline(String.raw`'<div [class]="[&quot;card&quot;, ...cl\u0061sses]"></div>'`)

      expectReferences(
        result,
        [
          ['static', 'card', 'card'],
          ['unresolved', '...classes', String.raw`...cl\u0061sses`],
        ],
        result.component,
        true,
      )
    })

    it('preserves ownership of ambiguous maps', () => {
      const result = inline(String.raw`'<div [class]="{ ...cl\u0061sses }"></div>'`)

      expectReferences(
        result,
        [['unresolved', '{ ...classes }', String.raw`{ ...cl\u0061sses }`]],
        result.component,
        true,
      )
    })
  })

  describe('invalid collection mappings', () => {
    it('propagates an invalid array entry mapping', () => {
      const result = external("['card', variant]")

      if (!(result.expression instanceof LiteralArray)) {
        throw new Error('Expected Angular array expression')
      }

      const entry = requireValue(result.expression.expressions[1])

      Object.assign(entry.span, { end: 100 })

      expect(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      ).toBeUndefined()
    })

    it('preserves maps with mismatched key and value counts', () => {
      const expression = '{ active: true }'
      const result = external(expression)

      if (!(result.expression instanceof LiteralMap)) {
        throw new Error('Expected Angular map expression')
      }

      result.expression.values.pop()

      expectReferences(result, [['unresolved', expression, expression]], undefined, true)
    })

    it('preserves maps with a missing value entry', () => {
      const expression = '{ active: true }'
      const result = external(expression)

      if (!(result.expression instanceof LiteralMap)) {
        throw new Error('Expected Angular map expression')
      }

      Reflect.deleteProperty(result.expression.values, '0')

      expectReferences(result, [['unresolved', expression, expression]], undefined, true)
    })

    it('preserves maps with an invalid property span', () => {
      const expression = '{ card: true, active: true }'
      const result = external(expression)

      if (!(result.expression instanceof LiteralMap)) {
        throw new Error('Expected Angular map expression')
      }

      const key = requireValue(result.expression.keys[1])

      Object.assign(key.span, { end: 100 })

      expectReferences(result, [['unresolved', expression, expression]], undefined, true)
    })

    it('rejects an ambiguous map with an invalid expression span', () => {
      const result = external('{ ...classes }')

      Object.assign(result.expression.span, { end: 100 })

      expect(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      ).toBeUndefined()
    })
  })

  describe('collection depth boundary', () => {
    it('extracts an array entry below the depth limit', () => {
      const entry = '('.repeat(62) + "'card'" + ')'.repeat(62)

      expectCollection(`[${entry}]`, [['static', 'card', 'card']])
    })

    it('counts array traversal towards the depth limit', () => {
      const entry = '('.repeat(63) + "'card'" + ')'.repeat(63)

      expectCollection(`[${entry}]`, [['unresolved', "'card'", "'card'"]])
    })

    it.each(["['card']", '{ active: true }'])(
      'extracts collection %j below the depth limit',
      (collection) => {
        const expression = '('.repeat(62) + collection + ')'.repeat(62)

        const name = collection.startsWith('[') ? 'card' : 'active'

        expectCollection(expression, [['static', name, name]])
      },
    )

    it.each(["['card']", '{ active: true }'])(
      'preserves collection %j at the depth limit',
      (collection) => {
        const expression = '('.repeat(64) + collection + ')'.repeat(64)

        expectCollection(expression, [['unresolved', collection, collection]])
      },
    )
  })
})

describe('Angular expression membership', () => {
  it.each([
    ["'card active card'", ['card', 'active'], [], true],
    ["''", [], [], true],
    ['classes', [], [], false],
    ['`card ${variant}`', ['card'], [], false],
    ['`card-${variant}`', [], [], false],
    ["'card ' + variant", ['card'], [], false],
    ["enabled ? 'card active' : 'card hidden'", ['card'], ['active', 'hidden'], true],
    ["enabled ? 'card' : 'card'", ['card'], [], true],
    ["enabled ? 'card' : variant", [], ['card'], false],
    ["enabled ? 'card' : ''", [], ['card'], true],
    ["enabled && 'card'", [], ['card'], false],
    ["classes || 'card'", [], ['card'], false],
    ["classes ?? 'card'", [], ['card'], false],
    ["['card', 'active']", ['card', 'active'], [], true],
    ["['card', variant]", ['card'], [], false],
    ["['card', 'card']", ['card'], [], true],
    ["['card', ...classes]", ['card'], [], false],
    ["['card', enabled ? 'active' : 'hidden']", ['card'], ['active', 'hidden'], true],
    ["['card', enabled ? 'active' : 'active']", ['card', 'active'], [], true],
    ['[]', [], [], true],
    ['{}', [], [], true],
    ['{ card: true, active: enabled }', ['card'], ['active'], true],
    ['{ card: false }', [], [], true],
    ['{ card: true, hidden: false }', ['card'], [], true],
    ['{ card: true, ...classes }', [], [], false],
    ['{ card: true, card: false }', [], [], false],
    ["enabled ? { card: true } : ['card']", ['card'], [], true],
  ] satisfies [string, string[], string[], boolean][])(
    'establishes membership for %j',
    (expression, established, possible, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
      )

      expect(analysis.evidence).toEqual({ established, possible, complete })
      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      )
    },
  )

  it('preserves reference certainty independently of shared branch membership', () => {
    const result = external("enabled ? 'card' : 'card'")
    const analysis = analyzeClassExpression(result.expression, result.valueSource)

    expect(analysis.evidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
    expect(analysis.references?.map((reference) => reference.kind)).toEqual([
      'possible',
      'possible',
    ])
  })

  it('preserves mapping failures as incomplete evidence', () => {
    const result = external("'card'")

    Object.assign(result.expression.span, { end: 100 })

    expect(analyzeClassExpression(result.expression, result.valueSource)).toEqual({
      references: undefined,
      evidence: { established: [], possible: [], complete: false },
      contribution: { operations: new Map(), complete: false },
    })
  })

  it('does not establish collection membership without collection support', () => {
    const result = external("['card']")

    expect(analyzeClassExpression(result.expression, result.valueSource).evidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })
})

describe('Angular primitive branch membership', () => {
  it.each([
    ["true && 'card'", ['card'], [], true],
    ["false && 'card'", [], [], false],
    ["null && 'card'", [], [], false],
    ["'' && 'card'", [], [], true],
    ["'enabled' && 'card'", ['card'], [], true],
    ["1 && 'card'", ['card'], [], true],
    ["0 && 'card'", [], [], false],
    ["'' || 'card'", ['card'], [], true],
    ["'card' || 'other'", ['card'], [], true],
    ["false || 'card'", ['card'], [], true],
    ["null || 'card'", ['card'], [], true],
    ["null ?? 'card'", ['card'], [], true],
    ["false ?? 'card'", [], [], false],
    ["'' ?? 'card'", [], [], true],
    ["'card' ?? 'other'", ['card'], [], true],
    ["true ? 'card' : 'other'", ['card'], [], true],
    ["false ? 'card' : 'other'", ['other'], [], true],
    ["null ? 'card' : 'other'", ['other'], [], true],
    ["true ? 'card' : classes", ['card'], [], true],
    ['false && classes', [], [], false],
    ["'card' || classes", ['card'], [], true],
    ["((true)) && 'card'", ['card'], [], true],
    ["((null)) ?? 'card'", ['card'], [], true],
    ["enabled && 'card'", [], ['card'], false],
    ["enabled ? 'card' : 'other'", [], ['card', 'other'], true],
    ["true ? ['card'] : classes", ['card'], [], true],
    ['false ? classes : { card: true }', ['card'], [], true],
  ] satisfies [string, string[], string[], boolean][])(
    'resolves primitive branch membership for %j',
    (expression, established, possible, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
      )

      expect(analysis.evidence).toEqual({ established, possible, complete })
    },
  )

  it('preserves authored references from unselected conditional branches', () => {
    const result = external("true ? 'card' : 'other'")
    const analysis = analyzeClassExpression(result.expression, result.valueSource)

    expect(analysis.references).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'other' },
    ])
  })

  it('preserves authored logical AND reference discovery', () => {
    const result = external("true && 'card'")
    const analysis = analyzeClassExpression(result.expression, result.valueSource)

    expect(analysis.references).toMatchObject([
      { kind: 'unresolved', expression: 'true' },
      { kind: 'possible', name: 'card' },
    ])
  })
})

describe('Angular expression contributions', () => {
  it.each([
    [
      "'card active'",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    ["''", [], true],
    ['classes', [], false],
    ["enabled ? 'card' : ''", [['card', ['enable', 'defer']]], true],
    ["enabled ? 'card' : 'card'", [['card', ['enable']]], true],
    ["enabled ? 'card' : classes", [['card', ['enable', 'disable', 'defer']]], false],
    ["true ? 'card' : 'hidden'", [['card', ['enable']]], true],
    ["false ? 'card' : 'hidden'", [['hidden', ['enable']]], true],
    ["true && 'card'", [['card', ['enable']]], true],
    ["'card' || classes", [['card', ['enable']]], true],
    ["null ?? 'card'", [['card', ['enable']]], true],
    [
      "['card', 'active']",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
  ] satisfies [string, [string, string[]][], boolean][])(
    'preserves contributions for %j',
    (expression, operations, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
      )

      expect(analysis.contribution).toEqual({
        operations: new Map(operations),
        complete,
      })
    },
  )
})

describe('Angular binding-specific map contributions', () => {
  it.each([
    ['{ card: true }', 'native', [['card', ['enable']]], true],
    ['{ card: false }', 'native', [['card', ['disable']]], true],
    ['{ card: null }', 'native', [['card', ['disable']]], true],
    ['{ card: undefined }', 'native', [['card', ['defer']]], true],
    ['{ card: undefined }', 'ng-class', [['card', ['disable']]], true],
    ['{ card: enabled }', 'native', [['card', ['enable', 'disable', 'defer']]], true],
    ['{ card: enabled }', 'ng-class', [['card', ['enable', 'disable']]], true],
    ["{ 'card active': true }", 'native', [], true],
    [
      "{ 'card active': true }",
      'ng-class',
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    ["{ 'card active': true, active: false }", 'native', [['active', ['disable']]], true],
    [
      "{ 'card active': true, active: false }",
      'ng-class',
      [
        ['card', ['enable']],
        ['active', ['enable', 'disable']],
      ],
      true,
    ],
    [
      "{ active: false, 'card active': true }",
      'ng-class',
      [
        ['active', ['disable', 'enable']],
        ['card', ['enable']],
      ],
      true,
    ],
    ['enabled ? { card: false } : {}', 'native', [['card', ['disable', 'defer']]], true],
    ['true ? { card: false } : { card: true }', 'native', [['card', ['disable']]], true],
    ['{ card: true, card: false }', 'native', [], false],
    ['{ card: true, ...classes }', 'ng-class', [], false],
    ['{}', 'native', [], true],
  ] satisfies [string, 'native' | 'ng-class', [string, string[]][], boolean][])(
    'preserves operations for %j in %s mode',
    (expression, mode, operations, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        mode,
      )

      expect(analysis.contribution).toMatchObject({
        operations: new Map(operations),
        complete,
      })

      if (mode === 'native') {
        expect(analysis.contribution.rawKeys).toBeUndefined()
      }

      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      )
    },
  )
})

describe('Angular binding-specific array contributions', () => {
  it.each([
    ["['card', 'active']", 'native', ['card', 'active'], true],
    ["['card', 'active']", 'ng-class', ['card', 'active'], true],
    ["['card active']", 'native', [], true],
    ["['card active']", 'ng-class', ['card', 'active'], true],
    ["['card', 42]", 'native', ['card', '42'], true],
    ["['card', 42]", 'ng-class', ['card'], false],
    ["['card', variant]", 'native', ['card'], false],
    ["['card', variant]", 'ng-class', ['card'], false],
    ["['card', 'card']", 'native', ['card'], true],
    ["['card', 'card']", 'ng-class', ['card'], true],
    ["[('card')]", 'native', ['card'], true],
    ["[('card')]", 'ng-class', ['card'], true],
    ["['']", 'native', [], true],
    ["['']", 'ng-class', [], true],
    ["['card', null]", 'native', ['card'], false],
    ["['card', false]", 'ng-class', ['card'], false],
    ['[]', 'native', [], true],
    ['[]', 'ng-class', [], true],
  ] satisfies [string, 'native' | 'ng-class', string[], boolean][])(
    'normalizes %j in %s mode',
    (expression, mode, names, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        mode,
      )

      expect(analysis.contribution).toMatchObject({
        operations: new Map(names.map((name) => [name, ['enable']])),
        complete,
      })

      if (mode === 'native') {
        expect(analysis.contribution.rawKeys).toBeUndefined()
      }

      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      )
    },
  )
})

describe('Angular alternative array contributions', () => {
  it.each([
    [
      "['card', enabled ? 'active' : 'hidden']",
      'native',
      [
        ['card', ['enable']],
        ['active', ['enable', 'defer']],
        ['hidden', ['defer', 'enable']],
      ],
      true,
    ],
    ["[enabled ? 'card' : 'card']", 'native', [['card', ['enable']]], true],
    ["[enabled ? 'card active' : 'hidden']", 'native', [['hidden', ['defer', 'enable']]], true],
    [
      "[enabled ? 'card active' : 'card hidden']",
      'ng-class',
      [
        ['card', ['enable']],
        ['active', ['enable', 'defer']],
        ['hidden', ['defer', 'enable']],
      ],
      true,
    ],
    ["[true ? 'card' : variant]", 'native', [['card', ['enable']]], true],
    ["[false ? 'card' : 'hidden']", 'ng-class', [['hidden', ['enable']]], true],
    ["[true && 'card']", 'native', [['card', ['enable']]], true],
    ["['card' || variant]", 'native', [['card', ['enable']]], true],
    ["[null ?? 'card']", 'ng-class', [['card', ['enable']]], true],
    ["['' || 'card']", 'native', [['card', ['enable']]], true],
    ["[enabled ? 'card' : variant]", 'native', [['card', ['enable', 'defer']]], false],
    ["[variant ?? 'card']", 'native', [['card', ['enable', 'defer']]], false],
  ] satisfies [string, 'native' | 'ng-class', [string, string[]][], boolean][])(
    'preserves alternative entries for %j in %s mode',
    (expression, mode, operations, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        mode,
      )

      expect(analysis.contribution).toMatchObject({
        operations: new Map(operations),
        complete,
      })

      if (mode === 'native') {
        expect(analysis.contribution.rawKeys).toBeUndefined()
      }

      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      )
    },
  )
})

describe('Angular additive array contributions', () => {
  it.each([
    ["['card', enabled ? 'card' : '']", ['card'], [], true],
    ["[enabled ? 'card' : '', 'card']", ['card'], [], true],
    ["['card', enabled ? 'card' : 'active']", ['card'], ['active'], true],
    ["[enabled ? 'card' : 'active', 'card']", ['card'], ['active'], true],
    ["['card', enabled ? 'card' : variant]", ['card'], [], false],
    ["[enabled ? 'card' : variant, 'card']", ['card'], [], false],
    ["['card', variant]", ['card'], [], false],
    ["[variant, 'card']", ['card'], [], false],
  ] satisfies [string, string[], string[], boolean][])(
    'combines additive entries for %j',
    (expression, established, possible, complete) => {
      const result = external(expression)

      for (const mode of ['native', 'ng-class'] as const) {
        const analysis = analyzeClassExpression(
          result.expression,
          result.valueSource,
          undefined,
          true,
          mode,
        )

        const operations = analysis.contribution.operations

        expect(analysis.contribution.complete).toBe(complete)

        for (const name of established) {
          expect(operations.get(name)).toEqual(['enable'])
        }

        for (const name of possible) {
          expect(new Set(operations.get(name))).toEqual(new Set(['enable', 'defer']))
        }

        expect([...operations.keys()].sort()).toEqual([...established, ...possible].sort())

        for (const values of operations.values()) {
          expect(values).not.toContain('disable')
        }
      }
    },
  )
})

describe('Angular composed array contributions', () => {
  it.each([
    ["['card-' + 'active']", 'native', ['card-active'], true],
    ["['card-' + 'active']", 'ng-class', ['card-active'], true],
    ["['card' + ' active']", 'native', [], true],
    ["['card' + ' active']", 'ng-class', ['card', 'active'], true],
    ['[`card`]', 'native', ['card'], true],
    ['[`card active`]', 'native', [], true],
    ['[`card active`]', 'ng-class', ['card', 'active'], true],
    ["[`card-${'active'}`]", 'native', ['card-active'], true],
    ["[`card ${'active'}`]", 'ng-class', ['card', 'active'], true],
    ["[('card-' + 'active')]", 'native', ['card-active'], true],
    ["['' + '']", 'native', [], true],
    ["['' + '']", 'ng-class', [], true],
    ["['card-' + variant]", 'native', [], false],
    ["['card-' + variant]", 'ng-class', [], false],
    ['[`card-${variant}`]', 'native', [], false],
    ["['card', `active-${variant}`]", 'native', ['card'], false],
    ["['card', 'card-' + 'active']", 'native', ['card', 'card-active'], true],
    ["['card' + ('-' + 'active')]", 'native', ['card-active'], true],
  ] satisfies [string, 'native' | 'ng-class', string[], boolean][])(
    'normalizes composed entries for %j in %s mode',
    (expression, mode, names, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        mode,
      )

      expect(analysis.contribution).toMatchObject({
        operations: new Map(names.map((name) => [name, ['enable']])),
        complete,
      })

      if (mode === 'native') {
        expect(analysis.contribution.rawKeys).toBeUndefined()
      }

      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true),
      )
    },
  )
})

describe('Angular interpolation string conversion', () => {
  it.each([
    ["'card'", 'card'],
    ["''", ''],
    ['true', 'true'],
    ['false', 'false'],
    ['0', '0'],
    ['42', '42'],
    ['null', ''],
    ['undefined', ''],
    ['((false))', 'false'],
    ['((null))', ''],
    ["'card-' + 'active'", 'card-active'],
    ["'card' + ' active'", 'card active'],
    ['`card`', 'card'],
    ["`card-${'active'}`", 'card-active'],
    ['variant', undefined],
    ['state.active', undefined],
    ["'card-' + variant", undefined],
    ['`card-${variant}`', undefined],
    ["['card']", undefined],
    ['{ card: true }', undefined],
  ] satisfies [string, string | undefined][])(
    'converts %j conservatively',
    (expression, expected) => {
      const result = external(expression)

      expect(readInterpolationString(result.expression, result.valueSource)).toBe(expected)
    },
  )

  it('respects the expression depth limit', () => {
    const result = external("'card'")

    expect(readInterpolationString(result.expression, result.valueSource, 64)).toBeUndefined()
  })
})

describe('Angular interpolation membership', () => {
  function staticFragment(value: string): AngularInterpolationFragment {
    const result = external("''")

    return {
      kind: 'static',
      start: 0,
      end: value.length,
      source: { ...result.valueSource, value },
    }
  }

  function expressionFragment(value: string): AngularInterpolationFragment {
    const result = external(value)

    return {
      kind: 'expression',
      start: 0,
      end: value.length,
      source: result.valueSource,
      expression: result.expression,
    }
  }

  it.each([
    ['card ', 'false', '', ['card', 'false'], true],
    ['card ', 'true', '', ['card', 'true'], true],
    ['card ', '42', '', ['card', '42'], true],
    ['card ', 'null', '', ['card'], true],
    ['card ', 'undefined', '', ['card'], true],
    ['card-', "'active'", '', ['card-active'], true],
    ['card-', "'active'", '-large', ['card-active-large'], true],
    ['card ', "'active hidden'", '', ['card', 'active', 'hidden'], true],
    ['card ', 'variant', '', ['card'], false],
    ['card-', 'variant', '', [], false],
    ['card ', 'variant', ' active', ['card', 'active'], false],
    ['card-', 'variant', '-active', [], false],
    ['', 'variant', '', [], false],
    ['', "''", '', [], true],
    ['card', 'null', '-active', ['card-active'], true],
    ['card ', "'card'", '', ['card'], true],
    ['', "'card-' + 'active'", '', ['card-active'], true],
  ] satisfies [string, string, string, string[], boolean][])(
    'establishes membership for %j + %j + %j',
    (prefix, expression, suffix, established, complete) => {
      expect(
        analyzeClassInterpolationEvidence([
          staticFragment(prefix),
          expressionFragment(expression),
          staticFragment(suffix),
        ]),
      ).toEqual({
        established,
        possible: [],
        complete,
      })
    },
  )

  it('combines consecutive known expressions', () => {
    expect(
      analyzeClassInterpolationEvidence([
        expressionFragment("'card-'"),
        expressionFragment("'active'"),
      ]),
    ).toEqual({
      established: ['card-active'],
      possible: [],
      complete: true,
    })
  })

  it('preserves uncertainty across consecutive unknown expressions', () => {
    expect(
      analyzeClassInterpolationEvidence([
        staticFragment('card '),
        expressionFragment('first'),
        expressionFragment('second'),
        staticFragment(' active'),
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: false,
    })
  })
})

describe('NgClass raw map keys', () => {
  it.each([
    ['{ card: true }', [['card', ['enable']]]],
    ['{ card: false }', [['card', ['disable']]]],
    ['{ card: undefined }', [['card', ['disable']]]],
    ['{ card: enabled }', [['card', ['enable', 'disable']]]],
    ["{ 'card active': true }", [['card active', ['enable']]]],
    [
      "{ 'card active': true, active: false }",
      [
        ['card active', ['enable']],
        ['active', ['disable']],
      ],
    ],
    [
      "{ active: false, 'card active': true }",
      [
        ['active', ['disable']],
        ['card active', ['enable']],
      ],
    ],
    ["{ ' card ': true }", [[' card ', ['enable']]]],
    ["{ '': false }", [['', ['disable']]]],
    ['{}', []],
  ] satisfies [string, [string, string[]][]][])(
    'preserves authored directive keys for %j',
    (expression, operations) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )

      expect(analysis.contribution.rawKeys).toEqual({
        operations: new Map(operations),
        complete: true,
      })
    },
  )

  it.each(['{ card: true, card: false }', '{ card: true, ...classes }'])(
    'does not establish raw keys for unsupported maps: %j',
    (expression) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )

      expect(analysis.contribution.rawKeys).toBeUndefined()
      expect(analysis.contribution.complete).toBe(false)
    },
  )
})

describe('NgClass raw array keys', () => {
  it.each([
    ['[]', [], true],
    ["['']", [['', ['enable']]], true],
    ["['card']", [['card', ['enable']]], true],
    ["['card active']", [['card active', ['enable']]], true],
    [
      "['card', 'active']",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    ["['card', 'card']", [['card', ['enable']]], true],
    ["[' card ']", [[' card ', ['enable']]], true],
    ["['card-' + 'active']", [['card-active', ['enable']]], true],
    ["[`card ${'active'}`]", [['card active', ['enable']]], true],
    ["['card', variant]", [['card', ['enable']]], false],
    ["['card', 42]", [['card', ['enable']]], false],
    ['[variant]', [], false],
    ["[enabled ? 'card' : 'card']", [['card', ['enable']]], true],
    [
      "[enabled ? 'card active' : 'card hidden']",
      [
        ['card active', ['enable', 'defer']],
        ['card hidden', ['defer', 'enable']],
      ],
      true,
    ],
    [
      "['card', enabled ? 'card' : 'active']",
      [
        ['card', ['enable']],
        ['active', ['defer', 'enable']],
      ],
      true,
    ],
    ["[true ? 'card' : variant]", [['card', ['enable']]], true],
    ["[null ?? 'card']", [['card', ['enable']]], true],
    ["['card\u00a0active']", [['card\u00a0active', ['enable']]], true],
  ] satisfies [string, [string, string[]][], boolean][])(
    'preserves raw array keys for %j',
    (expression, operations, complete) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )

      expect(analysis.contribution.rawKeys).toEqual({
        operations: new Map(operations),
        complete,
      })
    },
  )
})

describe('NgClass alternative raw map keys', () => {
  it.each([
    ['enabled ? { card: true } : { card: false }', [['card', ['enable', 'disable']]]],
    ['enabled ? { card: true } : {}', [['card', ['enable', 'defer']]]],
    [
      "enabled ? { 'card active': true } : { active: false }",
      [
        ['card active', ['enable', 'defer']],
        ['active', ['defer', 'disable']],
      ],
    ],
    ['true ? { card: true } : { card: false }', [['card', ['enable']]]],
  ] satisfies [string, [string, string[]][]][])(
    'preserves alternative raw map keys for %j',
    (expression, operations) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )

      expect(analysis.contribution.rawKeys).toEqual({
        operations: new Map(operations),
        complete: true,
      })
    },
  )
})

describe('Angular expression whitespace modes', () => {
  it.each([
    "'card\\u00a0active'",
    "'card&#160;active'",
    "'card\u2003active'",
    '`card\u00a0active`',
    "['card\\u00a0active']",
    "{ 'card\\u00a0active': true }",
  ])('extracts directive tokens from %j', (expression) => {
    expectReferences(
      external(expression),
      [
        ['static', 'card', 'card'],
        ['static', 'active', 'active'],
      ],
      undefined,
      true,
      'angular',
    )
  })

  it('preserves possible certainty for directive map keys', () => {
    expectReferences(
      external("{ 'card\\u00a0active': enabled }"),
      [
        ['possible', 'card', 'card'],
        ['possible', 'active', 'active'],
      ],
      undefined,
      true,
      'angular',
    )
  })

  it('propagates whitespace mode through conditional branches', () => {
    expectReferences(
      external("enabled ? 'card\\u00a0active' : 'hidden'"),
      [
        ['possible', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('preserves repeated directive token occurrences', () => {
    expectReferences(
      external("'card\\u00a0card'"),
      [
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('preserves default CSS whitespace semantics', () => {
    expectReferences(external("'card\\u00a0active'"), [
      ['static', 'card\u00a0active', 'card\\u00a0active'],
    ])
  })

  it('selects directive whitespace for NgClass analysis', () => {
    const result = external("'card\\u00a0active'")
    const analysis = analyzeClassExpression(
      result.expression,
      result.valueSource,
      undefined,
      true,
      'ng-class',
    )

    expect(analysis.evidence).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })

    expect(analysis.references).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'active' },
    ])
  })
})

describe('Angular composed expression whitespace modes', () => {
  it.each([
    "'card' + '\\u00a0active'",
    "'card\\u00a0' + 'active'",
    "'card' + '&#160;active'",
    "'card' + '\\u2003active'",
    "`card\\u00a0${'active'}`",
    "`${'card'}\\u00a0active`",
    "('card' + '\\u00a0') + 'active'",
    "['card' + '\\u00a0active']",
  ])('extracts composed directive tokens from %j', (expression) => {
    expectReferences(
      external(expression),
      [
        ['static', 'card', 'card'],
        ['static', 'active', 'active'],
      ],
      undefined,
      true,
      'angular',
    )
  })

  it('establishes a boundary before an unknown operand', () => {
    expectReferences(
      external("'card\\u00a0' + variant"),
      [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('establishes a boundary after an unknown operand', () => {
    expectReferences(
      external("variant + '\\u00a0active'"),
      [
        ['unresolved', 'variant', 'variant'],
        ['static', 'active', 'active'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('establishes template boundaries around unknown substitutions', () => {
    expectReferences(
      external('`card\\u00a0${variant}\\u2003active`'),
      [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'active', 'active'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('preserves uncertainty without a token boundary', () => {
    expectReferences(
      external("'card-' + variant"),
      [['unresolved', 'variant', 'variant']],
      undefined,
      false,
      'angular',
    )
  })

  it('preserves default CSS composition boundaries', () => {
    expectReferences(external("'card\\u00a0' + variant"), [['unresolved', 'variant', 'variant']])
  })

  it('preserves repeated composed token occurrences', () => {
    expectReferences(
      external("'card' + '\\u00a0card'"),
      [
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
      ],
      undefined,
      false,
      'angular',
    )
  })

  it('establishes composed directive membership', () => {
    const result = external("'card' + '\\u00a0active'")
    const analysis = analyzeClassExpression(
      result.expression,
      result.valueSource,
      undefined,
      true,
      'ng-class',
    )

    expect(analysis.evidence).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })

    expect(analysis.contribution.rawKeys).toEqual({
      operations: new Map([
        ['card', ['enable']],
        ['active', ['enable']],
      ]),
      complete: true,
    })
  })

  it('preserves composed raw array keys independently of references', () => {
    const result = external("['card' + '\\u00a0active']")
    const analysis = analyzeClassExpression(
      result.expression,
      result.valueSource,
      undefined,
      true,
      'ng-class',
    )

    expect(analysis.references).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'active' },
    ])

    expect(analysis.contribution.rawKeys).toEqual({
      operations: new Map([['card\u00a0active', ['enable']]]),
      complete: true,
    })
  })
})

describe('NgClass raw string keys', () => {
  it.each([
    ["''", []],
    ["'card'", ['card']],
    ["'card active'", ['card', 'active']],
    ["' card  active '", ['card', 'active']],
    ["'card card'", ['card']],
    ["'card\u00a0active'", ['card', 'active']],
    ["'card-' + 'active'", ['card-active']],
    ["'card' + ' active'", ['card', 'active']],
    ['`card active`', ['card', 'active']],
    ["`card ${'active'}`", ['card', 'active']],
    ["('card active')", ['card', 'active']],
    ['null', []],
    ['undefined', []],
    ["null ?? 'card'", ['card']],
    ["true ? 'card' : variant", ['card']],
  ] satisfies [string, string[]][])(
    'preserves directive string keys for %j',
    (expression, names) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )
      const operations = new Map(names.map((name) => [name, ['enable']]))

      expect(analysis.contribution).toEqual({
        operations,
        complete: true,
        rawKeys: {
          operations,
          complete: true,
        },
      })

      expect(analysis.references).toEqual(
        extractClassExpression(result.expression, result.valueSource, undefined, true, 'angular'),
      )
    },
  )

  it.each(['variant', "'card-' + variant", '`card-${variant}`', '42', 'true'])(
    'does not establish raw string keys for %j',
    (expression) => {
      const result = external(expression)
      const analysis = analyzeClassExpression(
        result.expression,
        result.valueSource,
        undefined,
        true,
        'ng-class',
      )

      expect(analysis.contribution.rawKeys).toBeUndefined()
      expect(analysis.contribution.complete).toBe(false)
    },
  )

  it('preserves alternative string and map keys', () => {
    const result = external("enabled ? 'card active' : { card: false }")
    const analysis = analyzeClassExpression(
      result.expression,
      result.valueSource,
      undefined,
      true,
      'ng-class',
    )

    expect(analysis.contribution.rawKeys).toEqual({
      operations: new Map([
        ['card', ['enable', 'disable']],
        ['active', ['enable', 'defer']],
      ]),
      complete: true,
    })
  })

  it('preserves native string contribution representation', () => {
    const result = external("'card active'")
    const analysis = analyzeClassExpression(
      result.expression,
      result.valueSource,
      undefined,
      true,
      'native',
    )

    expect(analysis.contribution).toEqual({
      operations: new Map([
        ['card', ['enable']],
        ['active', ['enable']],
      ]),
      complete: true,
    })
  })
})
