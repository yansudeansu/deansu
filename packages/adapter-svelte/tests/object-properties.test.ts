import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { collectObjectProperties, resolveObjectLiteral } from '../src/object-properties.js'

function collect(expression: string) {
  const root = parse(`<script lang="ts"></script>{(${expression})}`, { modern: true })

  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected expression tag')
  }

  const object = resolveObjectLiteral(node.expression)

  if (!object) {
    throw new Error('Expected object expression')
  }

  return collectObjectProperties(object)
}

function summarize(expression: string) {
  const result = collect(expression)

  return {
    properties: result.properties.map(({ name, uncertain }) => ({ name, uncertain })),
    complete: result.complete,
  }
}

describe('collectObjectProperties', () => {
  it.each([
    '{ get card() { return true } }',
    '{ set card(value) { /* ignored */ } }',
    '{ get card() { return true }, set card(value) { /* ignored */ } }',
    '{ set card(value) { /* ignored */ }, get card() { return true } }',
    '{ card: true, get card() { return false } }',
    '{ card: true, set card(value) { /* ignored */ } }',
  ])('preserves accessor uncertainty in %s', (expression) => {
    expect(summarize(expression)).toEqual({
      properties: [{ name: 'card', uncertain: true }],
      complete: true,
    })
  })

  it('restores certainty after overwriting an accessor', () => {
    expect(summarize('{ get card() { return true }, card: false }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })

  it('preserves uncertainty when spreading an accessor', () => {
    expect(summarize('{ ...{ get card() { return true } } }')).toEqual({
      properties: [{ name: 'card', uncertain: true }],
      complete: true,
    })
  })

  it('restores certainty after overwriting a spread accessor', () => {
    expect(summarize('{ ...{ get card() { return true } }, card: false }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })

  it('does not downgrade unrelated properties for known accessors', () => {
    expect(summarize('{ card: true, get active() { return false } }')).toEqual({
      properties: [
        { name: 'card', uncertain: false },
        { name: 'active', uncertain: true },
      ],
      complete: true,
    })
  })

  it('accepts the property traversal limit', () => {
    const properties = Array.from({ length: 1024 }, (_, index) => `key${index}: true`)

    const result = collect(`{ ${properties.join(', ')} }`)

    expect(result.complete).toBe(true)
    expect(result.properties).toHaveLength(1024)
    expect(result.properties.every(({ uncertain }) => !uncertain)).toBe(true)
  })

  it('preserves uncertainty beyond the property traversal limit', () => {
    const properties = Array.from({ length: 1025 }, (_, index) => `key${index}: true`)

    const result = collect(`{ ${properties.join(', ')} }`)

    expect(result.complete).toBe(false)
    expect(result.properties).toHaveLength(1024)
    expect(result.properties.every(({ uncertain }) => uncertain)).toBe(true)
  })

  it('bounds deeply nested object spreads', () => {
    let expression = '{ active: true }'

    for (let depth = 0; depth < 64; depth += 1) {
      expression = `{ ...${expression} }`
    }

    expect(summarize(`{ card: true, ...${expression} }`)).toEqual({
      properties: [{ name: 'card', uncertain: true }],
      complete: false,
    })
  })

  it('restores explicit property certainty after a depth limitation', () => {
    let expression = '{ active: true }'

    for (let depth = 0; depth < 64; depth += 1) {
      expression = `{ ...${expression} }`
    }

    expect(summarize(`{ ...${expression}, card: true }`)).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: false,
    })
  })

  it('handles an empty object', () => {
    expect(summarize('{}')).toEqual({
      properties: [],
      complete: true,
    })
  })

  it('collects ordinary property names', () => {
    expect(summarize("{ card: true, 'active': false }")).toEqual({
      properties: [
        { name: 'card', uncertain: false },
        { name: 'active', uncertain: false },
      ],
      complete: true,
    })
  })

  it('collects shorthand properties', () => {
    expect(summarize('{ card }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })

  it('resolves duplicate properties using the last value', () => {
    const result = collect('{ card: true, card: false }')

    expect(result.properties).toHaveLength(1)
    expect(result.properties[0]?.property.value).toMatchObject({
      type: 'Literal',
      value: false,
    })
  })

  it('preserves insertion order when overwriting properties', () => {
    expect(
      collect('{ card: true, active: true, card: false }').properties.map(({ name }) => name),
    ).toEqual(['card', 'active'])
  })

  it('orders integer keys before ordinary names', () => {
    expect(
      collect('{ card: true, 10: true, 2: false }').properties.map(({ name }) => name),
    ).toEqual(['2', '10', 'card'])
  })

  it.each([
    ["{ ['card']: true }", 'card'],
    ["{ ['card' + '-base']: true }", 'card-base'],
    ['{ [`card`]: true }', 'card'],
    ['{ [42]: true }', '42'],
    ['{ [false]: true }', 'false'],
    ['{ [null]: true }', 'null'],
    ['{ [42n]: true }', '42'],
  ])('resolves computed property names in %s', (expression, name) => {
    expect(summarize(expression)).toEqual({
      properties: [{ name, uncertain: false }],
      complete: true,
    })
  })

  it('collects nested object spreads', () => {
    expect(summarize('{ card: true, ...{ ...{ active: true } } }')).toEqual({
      properties: [
        { name: 'card', uncertain: false },
        { name: 'active', uncertain: false },
      ],
      complete: true,
    })
  })

  it('resolves overwrites through object spreads', () => {
    const result = collect('{ card: true, ...{ card: false } }')

    expect(result.properties).toHaveLength(1)
    expect(result.properties[0]?.property.value).toMatchObject({
      type: 'Literal',
      value: false,
    })
  })

  it('downgrades earlier properties after an unknown spread', () => {
    expect(summarize('{ card: true, ...state }')).toEqual({
      properties: [{ name: 'card', uncertain: true }],
      complete: false,
    })
  })

  it('restores certainty for subsequent explicit properties', () => {
    expect(summarize('{ card: true, ...state, card: false }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: false,
    })
  })

  it('preserves uncertainty from unresolved computed names', () => {
    expect(summarize('{ card: true, [name]: false, active: true }')).toEqual({
      properties: [
        { name: 'card', uncertain: true },
        { name: 'active', uncertain: false },
      ],
      complete: false,
    })
  })

  it('retains method information', () => {
    const result = collect('{ card() { return true } }')

    expect(result.properties[0]?.property).toMatchObject({
      kind: 'init',
      method: true,
    })
  })

  it('retains getter information', () => {
    const result = collect('{ get card() { return true } }')

    expect(result.properties[0]?.property.kind).toBe('get')
  })

  it('retains setter information', () => {
    const result = collect('{ set card(value) { /* ignored */ } }')

    expect(result.properties[0]?.property.kind).toBe('set')
  })

  it('treats a prototype setter as incomplete evidence', () => {
    expect(summarize('{ __proto__: state, card: true }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: false,
    })
  })

  it('excludes inherited properties from object spreads', () => {
    expect(summarize('{ ...{ __proto__: state, card: true } }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })

  it('retains computed properties named __proto__', () => {
    expect(summarize("{ ['__proto__']: true }")).toEqual({
      properties: [{ name: '__proto__', uncertain: false }],
      complete: true,
    })
  })

  it('unwraps TypeScript object expressions', () => {
    expect(summarize('({ card: true } as const)')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })

  it('unwraps TypeScript object spread operands', () => {
    expect(summarize('{ ...({ card: true } as const) }')).toEqual({
      properties: [{ name: 'card', uncertain: false }],
      complete: true,
    })
  })
})
