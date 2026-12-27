import type { Identifier, StringLiteral, TemplateLiteral } from '@babel/types'
import { mapJavaScriptString } from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import type { VueExpression } from './expression.js'

type ClassCertainty = 'static' | 'possible'

export function extractLiteralClasses(
  node: Identifier | StringLiteral | TemplateLiteral,
  expression: VueExpression,
  kind: ClassCertainty,
): readonly ClassReference[] | undefined {
  let start: number
  let end: number
  let value: string
  let context: 'string' | 'template'

  switch (node.type) {
    case 'Identifier':
      if (node.start == null || node.end == null) {
        return undefined
      }

      start = node.start
      end = node.end
      value = node.name
      context = 'string'
      break

    case 'StringLiteral':
      if (node.start == null || node.end == null) {
        return undefined
      }

      start = node.start + 1
      end = node.end - 1
      value = node.value
      context = 'string'
      break

    case 'TemplateLiteral': {
      const quasi = node.quasis[0]

      if (
        node.expressions.length !== 0 ||
        node.quasis.length !== 1 ||
        !quasi ||
        quasi.start == null ||
        quasi.end == null ||
        typeof quasi.value.cooked !== 'string'
      ) {
        return undefined
      }

      start = quasi.start
      end = quasi.end
      value = quasi.value.cooked
      context = 'template'
      break
    }
  }

  if (start < 0 || end < start || end > expression.mapped.value.length) {
    return undefined
  }

  const raw = expression.mapped.value.slice(start, end)
  const mapped = mapJavaScriptString(raw, value, context)

  if (!mapped) {
    return undefined
  }

  const references: ClassReference[] = []

  for (const match of mapped.value.matchAll(/[^\t\n\f\r ]+/g)) {
    const name = match[0]
    const first = mapped.ranges[match.index]
    const last = mapped.ranges[match.index + name.length - 1]

    if (!first || !last) {
      return undefined
    }

    const location = expression.location(start + first.startOffset, start + last.endOffset)

    if (!location) {
      return undefined
    }

    references.push({ kind, name, location })
  }

  return references
}
