import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseCssDeclarationList } from '../src/declaration-list.js'

function parse(content: string) {
  const document: SourceDocument = {
    uri: 'file:///inline.css',
    languageId: 'css',
    content,
  }

  return parseCssDeclarationList(document)
}

describe('CSS declaration-list parsing', () => {
  it('preserves authored declaration order', () => {
    const result = parse('color: red; color: blue; margin: 10px')

    expect(result.complete).toBe(true)
    expect(result.declarations.map(({ property }) => property)).toEqual([
      'color',
      'color',
      'margin',
    ])
  })

  it('preserves importance independently for each declaration', () => {
    const result = parse('color: red !important; color: blue')

    expect(result.declarations.map(({ important }) => important)).toEqual([true, false])
  })

  it('preserves original declaration and value locations', () => {
    const content = 'color: red;\nmargin: 10px'
    const result = parse(content)
    const declaration = result.declarations[1]

    expect(declaration?.location.uri).toBe('file:///inline.css')
    expect(declaration?.location.range.start.offset).toBe(12)
    expect(declaration?.location.range.end.offset).toBe(content.length)
    expect(declaration?.valueLocation?.range.start.offset).toBe(20)
    expect(declaration?.valueLocation?.range.end.offset).toBe(content.length)
  })

  it('preserves grammar evidence', () => {
    const result = parse('color: red; margin: invalid')

    expect(result.declarations.map(({ valueEvidence }) => valueEvidence)).toEqual([
      'grammar-matched',
      'grammar-mismatch',
    ])
  })

  it('preserves decoded CSS-wide keywords', () => {
    const result = parse(String.raw`color: r\65 vert-layer`)

    expect(result.declarations[0]?.cssWideKeyword).toBe('revert-layer')
    expect(result.declarations[0]?.value).toBe(String.raw`r\65 vert-layer`)
  })

  it('preserves custom property name case', () => {
    const result = parse('--Brand: red; --brand: blue')

    expect(result.declarations.map(({ normalizedProperty }) => normalizedProperty)).toEqual([
      '--Brand',
      '--brand',
    ])
  })

  it.each([
    '',
    '8',
    ' 8 ',
    'var(--other)',
    'calc(8px + 2px)',
    '"hello"',
    "'hello'",
    '{ color: red; }',
    '[one two]',
    '(one two)',
    '([{}])',
    '8 /* valid comment */',
    'url(example.png)',
    'url("example.png")',
    '"a;b"',
    String.raw`"a\"b"`,
    String.raw`escaped\)`,
    String.raw`"escaped\\"`,
    String.raw`url(escaped\))`,
  ])('preserves complete custom property tokens: %s', (value) => {
    const result = parse(`--value:${value};`)

    expect(result.complete).toBe(true)
    expect(result.declarations).toHaveLength(1)
    expect(result.declarations[0]?.value).toBe(value)
    expect(result.declarations[0]?.valueEvidence).toBe('unresolved')
  })

  it.each([
    'calc(8px;',
    '"unfinished;',
    "'unfinished;",
    '8 /* unfinished',
    '{ color: red;',
    '[one two',
    '(one two',
    '8)',
    '8]',
    '8}',
    '([)]',
    'url(unfinished',
    '"first\nsecond"',
    'url(a b)',
    '"',
    "'",
    '/*/',
    String.raw`"unfinished\"`,
    String.raw`url(unfinished\)`,
  ])('preserves incomplete custom property tokens: %s', (value) => {
    const result = parse(`--value:${value}`)

    expect(result.complete).toBe(false)
  })

  it('preserves valid declarations before incomplete custom properties', () => {
    const result = parse('color:red; --value:calc(8px;')

    expect(result.complete).toBe(false)
    expect(result.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red',
      valueEvidence: 'grammar-matched',
    })
    expect(result.declarations[1]).toMatchObject({
      property: '--value',
      value: 'calc(8px;',
      valueEvidence: 'unresolved',
    })
  })

  it('preserves custom property importance and whitespace', () => {
    const result = parse('--Size:8 !important;')

    expect(result.complete).toBe(true)
    expect(result.declarations[0]).toMatchObject({
      normalizedProperty: '--Size',
      value: '8 ',
      important: true,
      valueEvidence: 'unresolved',
    })
  })

  it('does not split semicolons inside quoted values', () => {
    const result = parse('content: "a;b"; color: red')

    expect(result.complete).toBe(true)
    expect(result.declarations).toHaveLength(2)
    expect(result.declarations[0]?.value).toBe('"a;b"')
  })

  it.each(['', ' ', '/* comment */', ';'])('accepts an empty declaration list: %s', (content) => {
    expect(parse(content)).toEqual({
      declarations: [],
      complete: true,
    })
  })

  it('preserves incomplete evidence for malformed content', () => {
    const result = parse('color: red; broken; margin: 10px')

    expect(result.complete).toBe(false)
    expect(result.declarations.some(({ property }) => property === 'color')).toBe(true)
  })

  it('does not treat a stylesheet rule as inline declarations', () => {
    const result = parse('.card { color: red; }')

    expect(result.complete).toBe(false)
    expect(result.declarations).toHaveLength(0)
  })

  it('preserves unresolved substitution evidence', () => {
    const result = parse('color: var(--theme)')

    expect(result.complete).toBe(true)
    expect(result.declarations[0]?.valueEvidence).toBe('unresolved')
  })
})
