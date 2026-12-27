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
    ['`card-${variant}`', [['unresolved', '`card-${variant}`']]],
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
