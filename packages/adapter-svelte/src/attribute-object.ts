import type { ClassReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { extractClassExpression } from './class-expression.js'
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
  if (expression.type !== 'ObjectExpression') {
    return {
      classReferences: [],
      replacesClass: false,
      uncertain: true,
    }
  }

  let classValue: Expression | undefined
  let replacesClass = false
  let uncertain = false

  for (const property of expression.properties) {
    if (property.type === 'SpreadElement') {
      uncertain = true
      continue
    }

    const { key } = property
    const name =
      key.type === 'Identifier' && !property.computed
        ? key.name
        : key.type === 'Literal' && typeof key.value === 'string'
          ? key.value
          : undefined

    if (name === undefined) {
      uncertain = true
      continue
    }

    if (name !== 'class') {
      continue
    }

    replacesClass = true

    if (
      property.kind !== 'init' ||
      property.method ||
      property.value.type === 'AssignmentPattern' ||
      property.value.type === 'ArrayPattern' ||
      property.value.type === 'ObjectPattern' ||
      property.value.type === 'RestElement'
    ) {
      classValue = undefined
      uncertain = true
      continue
    }

    classValue = property.value
    uncertain = false
  }

  return {
    classReferences: classValue
      ? extractClassExpression(classValue, source, uncertain ? 'possible' : 'static')
      : [],
    replacesClass,
    uncertain,
  }
}
