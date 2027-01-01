import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { collectObjectProperties } from '../src/object-properties.js'

function collect(source: string) {
  const node = parseExpression(source, {
    plugins: ['typescript'],
    createParenthesizedExpressions: true,
  })

  if (node.type !== 'ObjectExpression') {
    throw new Error('Expected an object expression')
  }

  return collectObjectProperties(node)
}

describe('collectObjectProperties', () => {
  it.each([
    { source: '{}', names: [] },
    { source: '{ card: true, active: false }', names: ['card', 'active'] },
    { source: '{ card: true, active: true, card: false }', names: ['card', 'active'] },
    { source: "{ card: true, '2': true, '1': true }", names: ['1', '2', 'card'] },
    { source: '{ 10: true, 2: true, card: true }', names: ['2', '10', 'card'] },
    { source: "{ '01': true, '1': true, '0': true }", names: ['0', '1', '01'] },
    {
      source: "{ '4294967295': true, '4294967294': true, card: true }",
      names: ['4294967294', '4294967295', 'card'],
    },
    { source: "{ ['card']: true }", names: ['card'] },
    { source: "{ ['card-' + 'active']: true }", names: ['card-active'] },
    { source: '{ [2]: true, card: true }', names: ['2', 'card'] },
    { source: '{ card }', names: ['card'] },
    { source: "{ ['__proto__']: true }", names: ['__proto__'] },
    { source: '{ __proto__ }', names: ['__proto__'] },
  ])('collects ordered properties from $source', ({ source, names }) => {
    const result = collect(source)

    expect(result.properties.map(({ name }) => name)).toEqual(names)
    expect(result.properties.every(({ uncertain }) => !uncertain)).toBe(true)
    expect(result.complete).toBe(true)
  })

  it('retains the last value without changing property order', () => {
    const result = collect('{ card: true, active: true, card: false }')

    expect(result.properties[0]?.value).toMatchObject({
      type: 'BooleanLiteral',
      value: false,
    })
  })

  it.each([
    '{ card: true, ...values }',
    '{ card: true, [key]: false }',
    '{ card: true, get [key]() { return true } }',
  ])('preserves overwrite uncertainty for %s', (source) => {
    const result = collect(source)

    expect(result.properties[0]).toMatchObject({
      name: 'card',
      uncertain: true,
    })
    expect(result.complete).toBe(false)
  })

  it('establishes explicit writes after unknown properties', () => {
    const result = collect('{ ...values, card: true }')

    expect(result.properties[0]).toMatchObject({
      name: 'card',
      uncertain: false,
    })
    expect(result.complete).toBe(false)
  })

  it('restores certainty for a repeated explicit property', () => {
    const result = collect('{ card: false, ...values, card: true }')

    expect(result.properties[0]).toMatchObject({
      name: 'card',
      uncertain: false,
      value: { type: 'BooleanLiteral', value: true },
    })
    expect(result.complete).toBe(false)
  })

  it('preserves uncertainty from prototype modification', () => {
    const result = collect('{ __proto__: prototype, card: true }')

    expect(result.properties.map(({ name }) => name)).toEqual(['card'])
    expect(result.properties[0]?.uncertain).toBe(false)
    expect(result.complete).toBe(false)
  })

  it.each([
    {
      source: '{ ...{ card: true } }',
      names: ['card'],
    },
    {
      source: '{ card: true, ...{ active: true, label: false } }',
      names: ['card', 'active', 'label'],
    },
    {
      source: '{ ...{ ...{ card: true }, active: true } }',
      names: ['card', 'active'],
    },
    {
      source: '{ ...{}, card: true }',
      names: ['card'],
    },
    {
      source: '{ ...({ card: true } as object) }',
      names: ['card'],
    },
    {
      source: '{ ...({ card: true })! }',
      names: ['card'],
    },
    {
      source: '{ card: true, ...{ 10: true, 2: true } }',
      names: ['2', '10', 'card'],
    },
    {
      source: '{ ...{ __proto__: prototype, card: true } }',
      names: ['card'],
    },
    {
      source: "{ ...{ ['__proto__']: true } }",
      names: ['__proto__'],
    },
  ])('collects literal spread properties from $source', ({ source, names }) => {
    const result = collect(source)

    expect(result.properties.map(({ name }) => name)).toEqual(names)
    expect(result.properties.every(({ uncertain }) => !uncertain)).toBe(true)
    expect(result.complete).toBe(true)
  })

  it('preserves overwrite precedence across literal spreads', () => {
    const result = collect('{ card: true, active: true, ...{ card: false } }')

    expect(result.properties.map(({ name }) => name)).toEqual(['card', 'active'])
    expect(result.properties[0]?.value).toMatchObject({
      type: 'BooleanLiteral',
      value: false,
    })
    expect(result.complete).toBe(true)
  })

  it('preserves uncertainty from nested unknown spreads', () => {
    const result = collect('{ card: true, ...{ ...values, active: true } }')

    expect(result.properties).toMatchObject([
      { name: 'card', uncertain: true },
      { name: 'active', uncertain: false },
    ])
    expect(result.complete).toBe(false)
  })

  it('restores certainty after nested unknown spreads', () => {
    const result = collect('{ ...{ card: false, ...values }, card: true }')

    expect(result.properties[0]).toMatchObject({
      name: 'card',
      uncertain: false,
      value: { type: 'BooleanLiteral', value: true },
    })
    expect(result.complete).toBe(false)
  })

  it('bounds nested object spread depth', () => {
    const source = '{ ...'.repeat(70) + '{ card: true }' + ' }'.repeat(70)
    const result = collect(source)

    expect(result.properties).toEqual([])
    expect(result.complete).toBe(false)
  })

  it('shares the property budget across literal spreads', () => {
    const entries = Array.from({ length: 1100 }, (_, index) => `key${index}: true`)
    const result = collect(`{ ...{ ${entries.join(',')} } }`)

    expect(result.properties).toHaveLength(1023)
    expect(result.properties.every(({ uncertain }) => uncertain)).toBe(true)
    expect(result.complete).toBe(false)
  })

  it.each([
    "{ class: 'card', class() {} }",
    "{ class: 'card', get class() { return value } }",
    "{ class: 'card', ['class']() {} }",
    "{ class: 'card', ...{ class() {} } }",
  ])('retains known method overwrites in %s', (source) => {
    const result = collect(source)

    expect(result.properties).toMatchObject([
      {
        name: 'class',
        value: { type: 'ObjectMethod' },
        uncertain: false,
      },
    ])
    expect(result.complete).toBe(true)
  })

  it('preserves unrelated properties alongside known methods', () => {
    const result = collect("{ class: 'card', other() {} }")

    expect(result.properties).toMatchObject([
      {
        name: 'class',
        value: { type: 'StringLiteral', value: 'card' },
        uncertain: false,
      },
      {
        name: 'other',
        value: { type: 'ObjectMethod' },
        uncertain: false,
      },
    ])
    expect(result.complete).toBe(true)
  })

  it('allows data properties to replace methods', () => {
    const result = collect("{ class() {}, class: 'card' }")

    expect(result.properties).toMatchObject([
      {
        name: 'class',
        value: { type: 'StringLiteral', value: 'card' },
        uncertain: false,
      },
    ])
    expect(result.complete).toBe(true)
  })

  it('bounds property collection', () => {
    const entries = Array.from({ length: 1100 }, (_, index) => `key${index}: true`)
    const result = collect(`{ ${entries.join(',')} }`)

    expect(result.properties).toHaveLength(1024)
    expect(result.properties.every(({ uncertain }) => uncertain)).toBe(true)
    expect(result.complete).toBe(false)
  })
})
