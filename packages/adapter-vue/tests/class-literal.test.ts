import { describe, expect, it } from 'vitest'
import { extractLiteralClasses } from '../src/class-literal.js'
import { parseVueExpression } from '../src/expression.js'
import { createVueSource } from '../src/source.js'

function extract(raw: string, kind: 'static' | 'possible' = 'static') {
  const prefix = '<template><div :class="'
  const content = `${prefix}${raw}" /></template>`
  const source = createVueSource({
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  })

  const expression = parseVueExpression(raw, prefix.length, source)

  if (!expression) {
    throw new Error('Expected a parsed expression')
  }

  const node = expression.ast

  if (
    node.type !== 'StringLiteral' &&
    node.type !== 'TemplateLiteral' &&
    node.type !== 'Identifier'
  ) {
    throw new Error('Expected a supported literal node')
  }

  const references = extractLiteralClasses(node, expression, kind)

  return references?.map((reference) => ({
    ...reference,
    raw: content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
  }))
}

describe('extractLiteralClasses', () => {
  it.each([
    ["'card'", ['card'], ['card']],
    ["'card active'", ['card', 'active'], ['card', 'active']],
    ["'  card  '", ['card'], ['card']],
    ["'c&#97;rd'", ['card'], ['c&#97;rd']],
    ["'c\\u0061rd'", ['card'], ['c\\u0061rd']],
    ["'c&#97;r\\u0064'", ['card'], ['c&#97;r\\u0064']],
    ["'card\\tactive'", ['card', 'active'], ['card', 'active']],
    ["'card&#32;active'", ['card', 'active'], ['card', 'active']],
    ["'card\\u0020active'", ['card', 'active'], ['card', 'active']],
    ["'&#x1F3A8;'", ['🎨'], ['&#x1F3A8;']],
    ["'\\u{1F3A8}'", ['🎨'], ['\\u{1F3A8}']],
    ["'one&nbsp;two'", ['one\u00a0two'], ['one&nbsp;two']],
    ['&quot;card&quot;', ['card'], ['card']],
    ['`card active`', ['card', 'active'], ['card', 'active']],
    ['`card\r\nactive`', ['card', 'active'], ['card', 'active']],
    ['`c&#97;r\\u0064`', ['card'], ['c&#97;r\\u0064']],
    ['active', ['active'], ['active']],
    ['\\u0061ctive', ['active'], ['\\u0061ctive']],
    ["'card card'", ['card', 'card'], ['card', 'card']],
  ])('preserves class names and authored ranges for %s', (raw, names, rawNames) => {
    const references = extract(raw)

    expect(references?.map((reference) => reference.kind)).toEqual(names.map(() => 'static'))
    expect(
      references?.map((reference) =>
        reference.kind === 'unresolved' ? undefined : reference.name,
      ),
    ).toEqual(names)
    expect(references?.map((reference) => reference.raw)).toEqual(rawNames)
  })

  it('preserves possible class certainty', () => {
    expect(extract("'active selected'", 'possible')).toMatchObject([
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'selected' },
    ])
  })

  it.each(["''", "'   '", '``'])('supports empty class literals %s', (raw) => {
    expect(extract(raw)).toEqual([])
  })

  it('does not interpret interpolated template literals', () => {
    expect(extract('`card-${variant}`')).toBeUndefined()
  })

  it('preserves separate source locations for repeated classes', () => {
    const references = extract("'card card'")

    expect(references).toHaveLength(2)
    expect(references?.[0]?.location).not.toEqual(references?.[1]?.location)
  })
})
