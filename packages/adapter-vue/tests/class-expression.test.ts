import { describe, expect, it } from 'vitest'
import { extractClassExpression } from '../src/class-expression.js'
import { parseVueExpression } from '../src/expression.js'
import { createVueSource } from '../src/source.js'

function extract(raw: string) {
  const source = createVueSource({
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content: raw,
  })

  const expression = parseVueExpression(raw, 0, source)

  if (!expression) {
    throw new Error('Expected a parsed expression')
  }

  return extractClassExpression(expression).map((reference) => ({
    kind: reference.kind,
    value: reference.kind === 'unresolved' ? reference.expression : reference.name,
    raw: raw.slice(reference.location.range.start.offset, reference.location.range.end.offset),
  }))
}

describe('extractClassExpression', () => {
  it.each([
    ["'card'", [['static', 'card']]],
    [
      "['card', 'active']",
      [
        ['static', 'card'],
        ['static', 'active'],
      ],
    ],
    [
      "['card', ['active']]",
      [
        ['static', 'card'],
        ['static', 'active'],
      ],
    ],
    [
      "['card', , 'active']",
      [
        ['static', 'card'],
        ['static', 'active'],
      ],
    ],
    ['{ 123: true }', [['unresolved', '123: true']]],
    [
      '{ 123: true, active: true }',
      [
        ['unresolved', '123: true'],
        ['possible', 'active'],
      ],
    ],
    ['{ active: selected }', [['possible', 'active']]],
    ['{ active: true }', [['static', 'active']]],
    ['{ active: false }', []],
    ['{ active: true, active: false }', []],
    ['{ active: false, active: true }', [['static', 'active']]],
    ["{ active: true, 'active': false }", []],
    [
      '{ active: true, ...classes }',
      [
        ['possible', 'active'],
        ['unresolved', '...classes'],
      ],
    ],
    [
      '{ active: true, [name]: false }',
      [
        ['possible', 'active'],
        ['unresolved', '[name]: false'],
      ],
    ],
    ['{ __proto__: true }', [['unresolved', '__proto__: true']]],
    ['{ __proto__ }', [['possible', '__proto__']]],
    [
      '{ __proto__: prototype, __proto__ }',
      [
        ['unresolved', '__proto__: prototype'],
        ['possible', '__proto__'],
      ],
    ],
    [
      '{ __proto__, __proto__: prototype }',
      [
        ['possible', '__proto__'],
        ['unresolved', '__proto__: prototype'],
      ],
    ],
    [
      '{ active: true, __proto__: prototype }',
      [
        ['possible', 'active'],
        ['unresolved', '__proto__: prototype'],
      ],
    ],
    ["{ ' __proto__': true }", [['static', '__proto__']]],
    ["{ '__proto__': prototype }", [['unresolved', "'__proto__': prototype"]]],
    ['{ active: null }', []],
    ['{ active: 0 }', []],
    ['{ active: 1 }', [['static', 'active']]],
    ["{ active: '' }", []],
    ["{ active: 'yes' }", [['static', 'active']]],
    ["{ active: 'false' }", [['static', 'active']]],
    ["{ active: '0' }", [['static', 'active']]],
    ['{ active: true, active: 0 }', []],
    ['{ active: false, active: 1 }', [['static', 'active']]],
    [
      '{ active: 1, ...classes }',
      [
        ['possible', 'active'],
        ['unresolved', '...classes'],
      ],
    ],
    [
      "selected ? { active: 1 } : { inactive: 'yes' }",
      [
        ['possible', 'active'],
        ['possible', 'inactive'],
      ],
    ],
    ['{ active }', [['possible', 'active']]],
    [
      "{ 'card active': selected }",
      [
        ['possible', 'card'],
        ['possible', 'active'],
      ],
    ],
    [
      '{ card: true, active: selected, hidden: false }',
      [
        ['static', 'card'],
        ['possible', 'active'],
      ],
    ],
    [
      "selected ? 'active' : 'inactive'",
      [
        ['possible', 'active'],
        ['possible', 'inactive'],
      ],
    ],
    [
      "selected ? { active: true } : ['inactive']",
      [
        ['possible', 'active'],
        ['possible', 'inactive'],
      ],
    ],
    [
      "selected && 'active'",
      [
        ['unresolved', 'selected'],
        ['possible', 'active'],
      ],
    ],
    [
      "'card' || 'fallback'",
      [
        ['possible', 'card'],
        ['possible', 'fallback'],
      ],
    ],
    [
      "classes ?? 'fallback'",
      [
        ['unresolved', 'classes'],
        ['possible', 'fallback'],
      ],
    ],
    ['classes', [['unresolved', 'classes']]],
    [
      "['card', classes]",
      [
        ['static', 'card'],
        ['unresolved', 'classes'],
      ],
    ],
    ['getClasses()', [['unresolved', 'getClasses()']]],
    ['{ [name]: true }', [['unresolved', '[name]: true']]],
    ['{ ...classes }', [['unresolved', '...classes']]],
    ['[...classes]', [['unresolved', '...classes']]],
    ["('card')", [['static', 'card']]],
    ["'card' as string", [['static', 'card']]],
    ["'card' satisfies string", [['static', 'card']]],
    ["'card'!", [['static', 'card']]],
    ["<string>'card'", [['static', 'card']]],
    ['true', []],
    ['false', []],
    ['null', []],
    ['42', []],
    ['[]', []],
    ['{}', []],
  ])('interprets class certainty for %s', (raw, expected) => {
    expect(extract(raw).map((reference) => [reference.kind, reference.value])).toEqual(expected)
  })

  it('preserves composed source locations within arrays and objects', () => {
    expect(extract("['c&#97;r\\u0064', { act\\u0069ve: selected }]")).toEqual([
      { kind: 'static', value: 'card', raw: 'c&#97;r\\u0064' },
      { kind: 'possible', value: 'active', raw: 'act\\u0069ve' },
    ])
  })

  it('preserves authored locations for unresolved encoded expressions', () => {
    expect(extract('getClasses(&quot;card&quot;)')).toEqual([
      {
        kind: 'unresolved',
        value: 'getClasses(&quot;card&quot;)',
        raw: 'getClasses(&quot;card&quot;)',
      },
    ])
  })

  it('limits deeply nested expression traversal', () => {
    const raw = '['.repeat(70) + "'card'" + ']'.repeat(70)

    expect(extract(raw)).toHaveLength(1)
    expect(extract(raw)[0]?.kind).toBe('unresolved')
  })
})

describe('Vue composed class expressions', () => {
  it.each([
    ["'card-' + 'active'", [['static', 'card-active']]],
    [
      "'card ' + 'active'",
      [
        ['static', 'card'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + suffix",
      [
        ['static', 'card'],
        ['unresolved', 'suffix'],
      ],
    ],
    ["'card-' + suffix", [['unresolved', 'suffix']]],
    [
      "prefix + ' active'",
      [
        ['unresolved', 'prefix'],
        ['static', 'active'],
      ],
    ],
    ["prefix + 'active'", [['unresolved', 'prefix']]],
    [
      "'card-' + variant + ' active'",
      [
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + (variant + ' active')",
      [
        ['static', 'card'],
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + (first + second)",
      [
        ['static', 'card'],
        ['unresolved', '(first + second)'],
      ],
    ],
    ['first + second', [['unresolved', 'first + second']]],
    ['1 + 2', [['unresolved', '1 + 2']]],
    [
      "1 + 2 + ' card'",
      [
        ['unresolved', '1 + 2'],
        ['static', 'card'],
      ],
    ],
    ["'card' - 'active'", [['unresolved', "'card' - 'active'"]]],
    [
      '`card ${variant} active`',
      [
        ['static', 'card'],
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    ['`card-${variant}`', [['unresolved', 'variant']]],
    ["`card-${'active'}`", [['static', 'card-active']]],
    ["`card${'-' + 'active'}`", [['static', 'card-active']]],
    [
      '`${first}${second}`',
      [
        ['unresolved', 'first'],
        ['unresolved', 'second'],
      ],
    ],
    [
      '`${first}middle${second}`',
      [
        ['unresolved', 'first'],
        ['unresolved', 'second'],
      ],
    ],
    [
      '`card ${getVariant()} active`',
      [
        ['static', 'card'],
        ['unresolved', 'getVariant()'],
        ['static', 'active'],
      ],
    ],
    [
      '`card ${42} active`',
      [
        ['static', 'card'],
        ['unresolved', '42'],
        ['static', 'active'],
      ],
    ],
    [
      "selected ? 'card-' + 'active' : `card ${variant}`",
      [
        ['possible', 'card-active'],
        ['possible', 'card'],
        ['unresolved', 'variant'],
      ],
    ],
    [
      "enabled && ('card-' + 'active')",
      [
        ['unresolved', 'enabled'],
        ['possible', 'card-active'],
      ],
    ],
    ["'' + ''", []],
    ["`card${''}`", [['static', 'card']]],
    [
      "['card-' + 'active', { selected: true }]",
      [
        ['static', 'card-active'],
        ['static', 'selected'],
      ],
    ],
    [
      "['surface', [`card ${variant} active`]]",
      [
        ['static', 'surface'],
        ['static', 'card'],
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    [
      "selected ? ['card-' + 'active'] : { inactive: true }",
      [
        ['possible', 'card-active'],
        ['possible', 'inactive'],
      ],
    ],
    ["('card-' as string) + ('active'!)", [['static', 'card-active']]],
    ["(&lt;string&gt;'card-') + 'active'", [['static', 'card-active']]],
  ])('analyzes string composition in %s', (raw, expected) => {
    expect(extract(raw).map((reference) => [reference.kind, reference.value])).toEqual(expected)
  })

  it('preserves authored ranges spanning composed string fragments', () => {
    expect(extract("'card-' + 'active'")).toEqual([
      {
        kind: 'static',
        value: 'card-active',
        raw: "card-' + 'active",
      },
    ])
  })

  it('preserves HTML entities and JavaScript escapes across fragments', () => {
    expect(extract(String.raw`'c&#97;' + 'r\u0064'`)).toEqual([
      {
        kind: 'static',
        value: 'card',
        raw: String.raw`c&#97;' + 'r\u0064`,
      },
    ])
  })

  it('preserves authored ranges around unresolved substitutions', () => {
    expect(extract('`c&#97;rd ${variant} active`')).toEqual([
      { kind: 'static', value: 'card', raw: 'c&#97;rd' },
      { kind: 'unresolved', value: 'variant', raw: 'variant' },
      { kind: 'static', value: 'active', raw: 'active' },
    ])
  })

  it('preserves encoded unresolved substitution text', () => {
    expect(extract('`card ${getClass(&quot;active&quot;)}`')).toEqual([
      { kind: 'static', value: 'card', raw: 'card' },
      {
        kind: 'unresolved',
        value: 'getClass(&quot;active&quot;)',
        raw: 'getClass(&quot;active&quot;)',
      },
    ])
  })

  it('recognizes whitespace introduced by HTML entity decoding', () => {
    expect(extract("'card&#32;' + variant")).toEqual([
      { kind: 'static', value: 'card', raw: 'card' },
      { kind: 'unresolved', value: 'variant', raw: 'variant' },
    ])
  })

  it('preserves unresolved evidence beyond the composition depth limit', () => {
    const expression = "'card-'" + ' as string'.repeat(65)
    const references = extract(`(${expression}) + 'active'`)

    expect(references).toHaveLength(1)
    expect(references[0]?.kind).toBe('unresolved')
  })
})
