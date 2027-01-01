import type { ClassReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { extractClassExpression } from './class-expression.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'
import type { SvelteSource } from './source.js'

type Expression = AST.ExpressionTag['expression']

interface AttributeObjectResult {
  readonly classReferences: readonly ClassReference[]
  readonly replacesClass: boolean
  readonly uncertain: boolean
}

export function extractAttributeObjectClasses(
  expression: Expression,
  source: SvelteSource,
): AttributeObjectResult {
  const object = resolveObjectLiteral(expression)

  if (!object) {
    return {
      classReferences: [],
      replacesClass: false,
      uncertain: true,
    }
  }

  const result = collectObjectProperties(object)
  const entry = result.properties.find((property) => property.name === 'class')

  if (!entry) {
    return {
      classReferences: [],
      replacesClass: false,
      uncertain: !result.complete,
    }
  }

  const { property } = entry
  const { value } = property

  if (
    property.kind !== 'init' ||
    property.method ||
    value.type === 'AssignmentPattern' ||
    value.type === 'ArrayPattern' ||
    value.type === 'ObjectPattern' ||
    value.type === 'RestElement'
  ) {
    return {
      classReferences: [],
      replacesClass: true,
      uncertain: true,
    }
  }

  return {
    classReferences: extractClassExpression(value, source, entry.uncertain ? 'possible' : 'static'),
    replacesClass: true,
    uncertain: entry.uncertain,
  }
}
