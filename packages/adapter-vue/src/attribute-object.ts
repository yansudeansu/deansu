import { isExpression } from '@babel/types'
import type { Expression } from '@babel/types'
import type { ClassReference } from '@deansu/contracts'
import { extractClassExpression } from './class-expression.js'
import type { VueExpression } from './expression.js'

export function extractAttributeObjectClasses(
  expression: VueExpression,
): readonly ClassReference[] {
  const { ast } = expression

  if (ast.type !== 'ObjectExpression') {
    return []
  }

  let classValue: Expression | undefined
  let uncertain = false

  for (const property of ast.properties) {
    if (property.type === 'SpreadElement' || property.computed) {
      uncertain = true
      continue
    }

    const { key } = property
    const name =
      key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : undefined

    if (name !== 'class') {
      continue
    }

    if (property.type !== 'ObjectProperty' || !isExpression(property.value)) {
      classValue = undefined
      uncertain = true
      continue
    }

    classValue = property.value
    uncertain = false
  }

  if (!classValue) {
    return []
  }

  const references = extractClassExpression({
    ...expression,
    ast: classValue,
  })

  return uncertain
    ? references.map((reference) =>
        reference.kind === 'static' ? { ...reference, kind: 'possible' as const } : reference,
      )
    : references
}
