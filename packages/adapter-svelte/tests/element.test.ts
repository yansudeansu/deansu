import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { parseSvelteDocument } from '../src/parser.js'
import { createSvelteSource } from '../src/source.js'

function analyzeElements(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }

  const parsed = parseSvelteDocument(document)

  expect(parsed.diagnostics).toEqual([])

  if (!parsed.root) {
    throw new Error('Expected a parsed Svelte component')
  }

  return normalizeElements(parsed.root.fragment, createSvelteSource(document))
}

function readLocation(content: string, location: SourceLocation | undefined) {
  if (!location) {
    throw new Error('Expected a source location')
  }

  return content.slice(location.range.start.offset, location.range.end.offset)
}

describe('normalizeElements', () => {
  it('preserves authored hierarchy and component ownership', () => {
    const content = '<section><div /><Card /></section>'
    const elements = analyzeElements(content)

    expect(elements).toHaveLength(1)
    expect(elements[0]).toMatchObject({
      origin: 'authored',
      structure: 'template',
      tagName: 'section',
      attributes: [],
      children: [
        { tagName: 'div', children: [] },
        { tagName: 'Card', children: [] },
      ],
    })

    expect(readLocation(content, elements[0]?.component)).toBe(content)
    expect(readLocation(content, elements[0]?.location)).toBe(content)
    expect(elements[0]?.children[0]?.component).toEqual(elements[0]?.component)
  })

  it('preserves elements across authored control-flow branches', () => {
    const elements = analyzeElements('<section>{#if active}<div />{:else}<Card />{/if}</section>')

    expect(elements[0]?.children.map((element) => element.tagName)).toEqual(['div', 'Card'])
  })

  it('returns an empty array when no elements are authored', () => {
    expect(analyzeElements('<script>const value = 1</script>')).toEqual([])
  })

  it('normalizes decoded static attributes with original source locations', () => {
    const content = '<div id="card" class="card&#32;active" hidden />'
    const attributes = analyzeElements(content)[0]?.attributes

    expect(attributes).toMatchObject([
      { name: 'id', value: 'card' },
      { name: 'class', value: 'card active' },
      { name: 'hidden', value: '' },
    ])

    expect(readLocation(content, attributes?.[1]?.location)).toBe('class="card&#32;active"')
    expect(readLocation(content, attributes?.[1]?.nameLocation)).toBe('class')
    expect(readLocation(content, attributes?.[1]?.valueLocation)).toBe('card&#32;active')
    expect(attributes?.[2]?.valueLocation).toBeUndefined()
  })

  it.each([
    ['<div class="" />', ''],
    ["<div class='' />", ''],
    ['<div class=card />', 'card'],
    ['<div class="card\r\nactive" />', 'card\r\nactive'],
  ])('preserves static attribute value ranges in %s', (content, value) => {
    const attribute = analyzeElements(content)[0]?.attributes[0]

    expect(attribute?.value).toBe(value)
    expect(readLocation(content, attribute?.valueLocation)).toBe(value)
  })

  it.each([
    ['<div class={classes} />', 'class', 'classes'],
    ['<div class="{classes}" />', 'class', 'classes'],
    ['<div class="card {variant} active" />', 'class', 'card {variant} active'],
    ['<div {id} />', 'id', 'id'],
  ])('normalizes dynamic attributes in %s', (content, name, expression) => {
    const element = analyzeElements(content)[0]
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toEqual([])
    expect(attribute).toMatchObject({
      kind: 'expression',
      name,
      expression,
    })
    expect(readLocation(content, attribute?.expressionLocation)).toBe(expression)

    if (attribute?.kind !== 'expression') {
      throw new Error('Expected an expression attribute')
    }

    expect(readLocation(content, attribute.nameLocation)).toBe(name)
  })

  it('normalizes spread attributes', () => {
    const content = '<div {...props} />'
    const element = analyzeElements(content)[0]
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toEqual([])
    expect(attribute).toMatchObject({
      kind: 'spread',
      expression: 'props',
    })
    expect(readLocation(content, attribute?.location)).toBe('{...props}')
    expect(readLocation(content, attribute?.expressionLocation)).toBe('props')
  })

  it('does not represent class directives or bindings as ordinary attributes', () => {
    const element = analyzeElements('<input class:active={enabled} bind:value={value} />')[0]

    expect(element?.attributes).toEqual([])
    expect(element?.dynamicAttributes).toBeUndefined()
  })

  it('preserves original offsets with BOM, Unicode, and CRLF', () => {
    const content = '\uFEFF😀\r\n<div class="card" id={identifier} />'
    const element = analyzeElements(content)[0]

    expect(readLocation(content, element?.location)).toBe('<div class="card" id={identifier} />')
    expect(readLocation(content, element?.attributes[0]?.valueLocation)).toBe('card')
    expect(readLocation(content, element?.dynamicAttributes?.[0]?.expressionLocation)).toBe(
      'identifier',
    )
    expect(readLocation(content, element?.component)).toBe(content)
  })
})
