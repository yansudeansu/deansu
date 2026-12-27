import { parseExpression } from '@babel/parser'
import { createStringMapping } from '@deansu/adapter-utils'
import type { MappedString } from '@deansu/adapter-utils'

function decodeNamedEntity(entity: string): string {
  const expression = parseExpression(`<x value="${entity}" />`, {
    plugins: ['jsx'],
  })

  if (expression.type !== 'JSXElement') {
    return entity
  }

  const attribute = expression.openingElement.attributes[0]

  return attribute?.type === 'JSXAttribute' && attribute.value?.type === 'StringLiteral'
    ? attribute.value.value
    : entity
}

function decodeNumericEntity(entity: string): string {
  const hexadecimal = entity.startsWith('&#x')
  const digits = entity.slice(hexadecimal ? 3 : 2, -1)
  const codePoint = Number.parseInt(digits, hexadecimal ? 16 : 10)

  return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity
}

export function createJSXStringMapper() {
  const namedEntities = new Map<string, string>()

  return function mapJSXString(raw: string, expectedValue: string): MappedString | undefined {
    const mapping = createStringMapping()
    let offset = 0

    for (const match of raw.matchAll(/&(?:#[0-9]+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]{0,8});/g)) {
      const entity = match[0]
      const start = match.index
      const end = start + entity.length

      mapping.appendLiteral(raw.slice(offset, start), offset)

      let decoded: string

      if (entity.startsWith('&#')) {
        decoded = decodeNumericEntity(entity)
      } else {
        const cached = namedEntities.get(entity)

        if (cached !== undefined) {
          decoded = cached
        } else {
          decoded = decodeNamedEntity(entity)
          namedEntities.set(entity, decoded)
        }
      }

      if (decoded === entity) {
        mapping.appendLiteral(entity, start)
      } else {
        mapping.append(decoded, start, end)
      }

      offset = end
    }

    mapping.appendLiteral(raw.slice(offset), offset)

    return mapping.finish(expectedValue)
  }
}
