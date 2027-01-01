import { isExpression } from '@babel/types'
import type { ClassReference } from '@deansu/contracts'
import { extractClassExpression } from './class-expression.js'
import type { VueExpression } from './expression.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'

export function extractAttributeObjectClasses(
  expression: VueExpression,
): readonly ClassReference[] {
  const object = resolveObjectLiteral(expression.ast)

  if (!object) {
    return []
  }

  const { properties } = collectObjectProperties(object)
  const classProperty = properties.find(({ name }) => name === 'class')

  if (!classProperty || !isExpression(classProperty.value)) {
    return []
  }

  const references = extractClassExpression({
    ...expression,
    ast: classProperty.value,
  })

  return classProperty.uncertain
    ? references.map((reference) =>
        reference.kind === 'static' ? { ...reference, kind: 'possible' as const } : reference,
      )
    : references
}
