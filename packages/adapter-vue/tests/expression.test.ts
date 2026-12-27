import { describe, expect, it } from 'vitest'
import { parseVueExpression } from '../src/expression.js'
import { createVueSource } from '../src/source.js'

function parse(raw: string) {
  const prefix = '<template><div :class="'
  const content = `${prefix}${raw}" /></template>`
  const source = createVueSource({
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  })

  return {
    result: parseVueExpression(raw, prefix.length, source),
    content,
  }
}

describe('parseVueExpression', () => {
  it.each([
    ["'card'", 'StringLiteral'],
    ["['card', 'active']", 'ArrayExpression'],
    ['{ active: selected }', 'ObjectExpression'],
    ["selected ? 'active' : 'inactive'", 'ConditionalExpression'],
    ["selected && 'active'", 'LogicalExpression'],
    ['classes', 'Identifier'],
    ["('card')", 'ParenthesizedExpression'],
    ["'card' as string", 'TSAsExpression'],
  ])('parses authored expressions for %s', (raw, type) => {
    expect(parse(raw).result?.ast.type).toBe(type)
  })

  it.each([
    ["'card'", "'card'"],
    ["'c&#97;rd'", "'card'"],
    ['&quot;card&quot;', '"card"'],
    ["'&#x1F3A8;'", "'🎨'"],
    ["'c\\u0061rd'", "'c\\u0061rd'"],
    ["  'card'  ", "  'card'  "],
    ["[\r\n'card'\r\n]", "[\n'card'\n]"],
  ])('preserves mapped expression content for %s', (raw, decoded) => {
    const { result, content } = parse(raw)

    expect(result?.mapped.value).toBe(decoded)

    const location = result?.location(0, decoded.length)

    expect(location?.uri).toBe('file:///Example.vue')
    expect(content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(raw)
  })

  it('maps decoded expression fragments to authored source ranges', () => {
    const { result, content } = parse("  'c&#97;rd'  ")
    const location = result?.location(3, 7)

    expect(content.slice(location?.range.start.offset, location?.range.end.offset)).toBe('c&#97;rd')
  })

  it.each(['', ' ', '{', '[', 'selected ?', 'first; second'])(
    'does not establish an expression for malformed input %j',
    (raw) => {
      expect(parse(raw).result).toBeUndefined()
    },
  )

  it.each([
    [-1, 2],
    [0, 0],
    [2, 1],
    [0, 100],
    [0.5, 2],
    [0, 2.5],
    [NaN, 2],
    [0, Infinity],
  ])('rejects invalid decoded source ranges %s..%s', (start, end) => {
    expect(parse("'card'").result?.location(start, end)).toBeUndefined()
  })
})
