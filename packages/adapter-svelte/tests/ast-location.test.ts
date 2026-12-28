import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { readAstRange, readAttributeNameRange } from '../src/ast-location.js'
import { collectTemplateElements } from '../src/template.js'

describe('readAstRange', () => {
  it.each([
    { start: 0, end: 0 },
    { start: 5, end: 10 },
  ])('accepts valid ranges: %j', (range) => {
    expect(readAstRange(range)).toEqual(range)
  })

  it.each([
    null,
    undefined,
    42,
    {},
    { start: 0 },
    { end: 1 },
    { start: '0', end: 1 },
    { start: 0, end: '1' },
    { start: 0.5, end: 1 },
    { start: 0, end: 1.5 },
    { start: -1, end: 1 },
    { start: 2, end: 1 },
    { start: NaN, end: 1 },
    { start: 0, end: Infinity },
  ])('rejects invalid ranges: %j', (node) => {
    expect(readAstRange(node)).toBeUndefined()
  })
})

describe('readAttributeNameRange', () => {
  it.each([
    ['<div id="card" />', 'id', 5],
    ['<div hidden />', 'hidden', 5],
    ['<div id={id} />', 'id', 5],
    ['<div id={identifier} />', 'id', 5],
    ['<div {id} />', 'id', 6],
    ['<div { id } />', 'id', 7],
    ['<div {\n  id\n} />', 'id', 9],
  ])('preserves the authored attribute name in %s', (content, name, start) => {
    const root = parse(content, { modern: true })
    const element = collectTemplateElements(root.fragment)[0]
    const attribute = element?.attributes[0]

    if (attribute?.type !== 'Attribute') {
      throw new Error('Expected an authored attribute')
    }

    const range = readAttributeNameRange(attribute)

    expect(range).toEqual({
      start,
      end: start + name.length,
    })
    expect(content.slice(range.start, range.end)).toBe(name)
  })
})
