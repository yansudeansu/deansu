import type { InlineStyleProperty, SourceLocation, UnresolvedInlineStyle } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { interpretReactInlineObject } from '../src/inline-style-object.js'

function location(offset: number): SourceLocation {
  return {
    uri: 'file:///example.tsx',
    range: {
      start: { line: 0, column: offset, offset },
      end: { line: 0, column: offset + 1, offset: offset + 1 },
    },
  }
}

function property(
  name: string,
  value: string | number | boolean | null,
  offset: number,
): Extract<InlineStyleProperty, { kind: 'static' }> {
  return {
    kind: 'static',
    property: name,
    value,
    location: location(offset),
    propertyLocation: location(offset + 1),
    valueLocation: location(offset + 2),
  }
}

function expression(name: string, offset: number): InlineStyleProperty {
  return {
    kind: 'unresolved',
    property: name,
    expression: 'dynamicValue',
    location: location(offset),
    propertyLocation: location(offset + 1),
    valueLocation: location(offset + 2),
  }
}

function spread(offset: number): UnresolvedInlineStyle {
  return {
    kind: 'unresolved',
    expression: '...styles',
    location: location(offset),
  }
}

describe('React inline object interpretation', () => {
  it('interprets supported static properties', () => {
    const result = interpretReactInlineObject([
      property('marginTop', 8, 0),
      property('opacity', 0.5, 10),
    ])

    expect(result.complete).toBe(true)
    expect(result.unresolved).toEqual([])
    expect(result.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['margin-top', '8px'],
      ['opacity', '0.5'],
    ])
  })

  it('preserves effective object ordering after duplicate writes', () => {
    const result = interpretReactInlineObject([
      property('marginTop', 8, 0),
      property('margin', '12px', 10),
      property('marginTop', 16, 20),
    ])

    expect(result.complete).toBe(true)
    expect(result.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['margin-top', '16px'],
      ['margin', '12px'],
    ])
  })

  it('preserves the locations of the effective authored write', () => {
    const effective = property('color', 'blue', 10)
    const result = interpretReactInlineObject([property('color', 'red', 0), effective])

    expect(result.declarations).toEqual([
      {
        property: 'color',
        value: 'blue',
        location: effective.location,
        propertyLocation: effective.propertyLocation,
        valueLocation: effective.valueLocation,
      },
    ])
  })

  it('does not retain an earlier value after an empty write', () => {
    const result = interpretReactInlineObject([
      property('color', 'red', 0),
      property('color', null, 10),
    ])

    expect(result.complete).toBe(true)
    expect(result.declarations).toEqual([])
  })

  it('preserves an effective unresolved property write', () => {
    const unresolved = expression('color', 10)
    const result = interpretReactInlineObject([property('color', 'red', 0), unresolved])

    expect(result.complete).toBe(false)
    expect(result.declarations).toEqual([])
    expect(result.unresolved).toEqual([unresolved])
  })

  it('allows a later static write to replace an unresolved property', () => {
    const result = interpretReactInlineObject([
      expression('color', 0),
      property('color', 'blue', 10),
    ])

    expect(result.complete).toBe(true)
    expect(result.unresolved).toEqual([])
    expect(result.declarations[0]?.value).toBe('blue')
  })

  it.each([0, 20])('preserves unknown object contributions at offset %s', (offset) => {
    const unresolved = spread(offset)
    const known = property('color', 'red', 10)
    const result = interpretReactInlineObject(
      offset === 0 ? [unresolved, known] : [known, unresolved],
    )

    expect(result.complete).toBe(false)
    expect(result.unresolved).toEqual([unresolved])
    expect(result.declarations[0]?.value).toBe('red')
  })

  it('preserves unsupported property normalization evidence', () => {
    const unsupported = property('margin-top', 8, 0)
    const result = interpretReactInlineObject([unsupported])

    expect(result.complete).toBe(false)
    expect(result.declarations).toEqual([])
    expect(result.unresolved).toEqual([unsupported])
  })

  it('preserves unsupported value normalization evidence', () => {
    const unsupported = property('color', 'red !important', 0)
    const result = interpretReactInlineObject([unsupported])

    expect(result.complete).toBe(false)
    expect(result.declarations).toEqual([])
    expect(result.unresolved).toEqual([unsupported])
  })

  it('preserves case-sensitive custom properties', () => {
    const result = interpretReactInlineObject([
      property('--Size', 8, 0),
      property('--size', 16, 10),
    ])

    expect(result.complete).toBe(true)
    expect(result.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['--Size', '8'],
      ['--size', '16'],
    ])
  })

  it('does not mutate authored entries', () => {
    const first = Object.freeze(property('color', 'red', 0))
    const second = Object.freeze(property('color', 'blue', 10))
    const entries = Object.freeze([first, second])

    interpretReactInlineObject(entries)

    expect(entries).toEqual([first, second])
    expect(first.value).toBe('red')
    expect(second.value).toBe('blue')
  })

  it('interprets an empty object without inventing declarations', () => {
    expect(interpretReactInlineObject([])).toEqual({
      declarations: [],
      unresolved: [],
      complete: true,
    })
  })
})
