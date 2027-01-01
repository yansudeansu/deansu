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

  it.each([
    ['class:active={enabled}', 'active', 'enabled'],
    ['class:active', 'active', 'active'],
    ['class:is-active={enabled}', 'is-active', 'enabled'],
    ['class:active={true}', 'active', 'true'],
    ['class:hidden={false}', 'hidden', 'false'],
  ])('preserves conditional class evidence for %s', (directive, name, expression) => {
    const content = `<div ${directive} />`
    const element = analyzeElements(content)[0]
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toEqual([])
    expect(element?.dynamicAttributes).toHaveLength(1)
    expect(attribute).toMatchObject({
      kind: 'class-toggle',
      name,
      expression,
    })

    if (attribute?.kind !== 'class-toggle') {
      throw new Error('Expected a class toggle')
    }

    expect(readLocation(content, attribute.location)).toBe(directive)
    expect(readLocation(content, attribute.nameLocation)).toBe(name)
    expect(readLocation(content, attribute.expressionLocation)).toBe(expression)
  })

  it('preserves static classes and dynamic attributes alongside class directives', () => {
    const element = analyzeElements(
      '<div class="card" class:active={enabled} {...props} id={identifier} />',
    )[0]

    expect(element?.attributes).toMatchObject([{ name: 'class', value: 'card' }])
    expect(element?.dynamicAttributes).toMatchObject([
      { kind: 'class-toggle', name: 'active', expression: 'enabled' },
      { kind: 'spread', expression: 'props' },
      { kind: 'expression', name: 'id', expression: 'identifier' },
    ])
  })

  it('does not represent unrelated bindings as ordinary attributes', () => {
    const element = analyzeElements('<input bind:value={value} />')[0]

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

describe('Class directive truthiness evidence', () => {
  it.each([
    ['true', 'truthy'],
    ['false', 'falsy'],
    ['null', 'falsy'],
    ['0', 'falsy'],
    ['1', 'truthy'],
    ['enabled', 'unknown'],
  ])('preserves truthiness for %s', (expression, truthiness) => {
    const element = analyzeElements(`<div class:active={${expression}} />`)[0]

    expect(element?.dynamicAttributes).toMatchObject([
      {
        kind: 'class-toggle',
        name: 'active',
        expression,
        truthiness,
      },
    ])
  })
})

describe('normalized element identity', () => {
  it('distinguishes native elements from component references', () => {
    const elements = analyzeElements('<div /><Card /><svg><circle /></svg>')

    expect(elements).toMatchObject([
      { tagName: 'div', identity: 'native' },
      { tagName: 'Card', identity: 'component' },
      {
        tagName: 'svg',
        identity: 'native',
        children: [{ tagName: 'circle', identity: 'native' }],
      },
    ])
  })
})

describe('template structural evidence', () => {
  it.each([
    ['<div />', 'established', 'single'],
    ['{#if active}<div />{/if}', 'conditional', 'single'],
    ['{#each items as item}<div />{/each}', 'conditional', 'repeated'],
    ['{#await promise}<div />{/await}', 'conditional', 'single'],
    ['{#key value}<div />{/key}', 'established', 'single'],
    ['{#snippet content()}<div />{/snippet}', 'unknown', 'unknown'],
    ['<Card />', 'unknown', 'unknown'],
  ] as const)('preserves structural evidence for %s', (markup, presence, multiplicity) => {
    expect(analyzeElements(markup)[0]?.structuralEvidence).toEqual({
      presence,
      multiplicity,
      parent: 'unknown',
      children: presence === 'unknown' ? 'unknown' : 'established',
    })
  })

  it('propagates conditional and repeated contexts to descendants', () => {
    const [target] = analyzeElements('{#each items as item}<section><div /></section>{/each}')

    expect(target?.children[0]?.structuralEvidence).toMatchObject({
      presence: 'conditional',
      multiplicity: 'repeated',
    })
  })

  it('does not classify an each fallback as repeated', () => {
    const elements = analyzeElements('{#each items as item}<div />{:else}<span />{/each}')

    expect(elements.map((element) => element.structuralEvidence)).toMatchObject([
      { presence: 'conditional', multiplicity: 'repeated' },
      { presence: 'conditional', multiplicity: 'single' },
    ])
  })

  it('preserves uncertainty across component boundaries', () => {
    const [target] = analyzeElements('<Card><div /></Card>')

    expect(target?.children[0]?.structuralEvidence?.presence).toBe('unknown')
  })
})

describe('native structural relationships', () => {
  function elements(markup: string) {
    return analyzeElements(markup)
  }

  it('establishes direct native parent relationships', () => {
    const [parent] = elements('<div><span /><p /></div>')

    expect(parent?.structuralEvidence?.children).toBe('established')
    expect(parent?.children).toHaveLength(2)
    expect(parent?.children[0]?.structuralEvidence?.parent).toBe('established')
    expect(parent?.children[1]?.structuralEvidence?.parent).toBe('established')
  })

  it('establishes empty native child sequences', () => {
    const [parent] = elements('<div />')

    expect(parent?.structuralEvidence?.children).toBe('established')
    expect(parent?.children).toHaveLength(0)
  })

  it('does not establish children across component boundaries', () => {
    const [parent] = elements('<div><MyCard /></div>')

    expect(parent?.structuralEvidence?.children).toBe('unknown')
    expect(parent?.children[0]?.structuralEvidence?.parent).toBe('unknown')
  })

  it('preserves uncertainty for dynamically supplied content', () => {
    const [parent] = elements('<div>{@html content}</div>')

    expect(parent?.structuralEvidence?.children).toBe('unknown')
  })

  it('preserves conditional child presence', () => {
    const [parent] = elements('<div>{#if active}<span />{/if}</div>')

    expect(parent?.children[0]?.structuralEvidence?.presence).toBe('conditional')
  })
})
