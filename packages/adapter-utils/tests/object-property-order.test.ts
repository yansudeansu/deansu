import { describe, expect, it } from 'vitest'
import { orderObjectProperties } from '../src/object-property-order.js'

function order(...names: string[]): readonly string[] {
  return orderObjectProperties(names.map((name) => ({ name }))).map((property) => property.name)
}

describe('orderObjectProperties', () => {
  it('handles empty input', () => {
    expect(order()).toEqual([])
  })

  it('preserves insertion order for ordinary names', () => {
    expect(order('card', 'active', 'base')).toEqual(['card', 'active', 'base'])
  })

  it('sorts array-index keys numerically', () => {
    expect(order('10', '2', '1', '0')).toEqual(['0', '1', '2', '10'])
  })

  it('places array-index keys before ordinary names', () => {
    expect(order('card', '10', 'active', '2')).toEqual(['2', '10', 'card', 'active'])
  })

  it('recognizes the maximum array-index key', () => {
    expect(order('card', '4294967294', '0')).toEqual(['0', '4294967294', 'card'])
  })

  it('preserves larger integer keys as ordinary names', () => {
    expect(order('4294967295', 'card', '4294967296', '1')).toEqual([
      '1',
      '4294967295',
      'card',
      '4294967296',
    ])
  })

  it.each([
    '',
    '00',
    '01',
    '-0',
    '-1',
    '+1',
    '1.0',
    '1.5',
    '1e2',
    '0x10',
    ' 1',
    '1 ',
    'NaN',
    'Infinity',
    '9007199254740991',
  ])('treats %j as an ordinary name', (name) => {
    expect(order('card', name, '2')).toEqual(['2', 'card', name])
  })

  it('accepts map value iterators', () => {
    const properties = new Map([
      ['card', { name: 'card', value: true }],
      ['2', { name: '2', value: false }],
      ['1', { name: '1', value: true }],
    ])

    expect(orderObjectProperties(properties.values())).toEqual([
      { name: '1', value: true },
      { name: '2', value: false },
      { name: 'card', value: true },
    ])
  })

  it('preserves property identity and additional information', () => {
    const card = { name: 'card', value: true, uncertain: false }
    const index = { name: '1', value: false, uncertain: true }

    const result = orderObjectProperties([card, index])

    expect(result[0]).toBe(index)
    expect(result[1]).toBe(card)
  })

  it('does not mutate the input collection', () => {
    const properties = Object.freeze([{ name: 'card' }, { name: '2' }, { name: '1' }])

    expect(orderObjectProperties(properties)).toEqual([
      { name: '1' },
      { name: '2' },
      { name: 'card' },
    ])

    expect(properties.map((property) => property.name)).toEqual(['card', '2', '1'])
  })

  it('leaves duplicate resolution to the caller', () => {
    expect(order('card', '2', 'card', '2')).toEqual(['2', '2', 'card', 'card'])
  })
})
