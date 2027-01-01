import { isExpression } from '@babel/types'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { analyzeClassExpressionEvidence } from './class-expression-evidence.js'
import { isClassPropertyName } from './class-property-writes.js'
import type { ClassStringMode } from './class-string-evidence.js'
import type { VueExpression } from './expression.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'

type PropertyPresence = 'absent' | 'present' | 'unknown'

export interface AttributeObjectClassEvidence {
  readonly presence: PropertyPresence
  readonly evidence: MarkupClassEvidence
  readonly competingProperties: PropertyPresence
}

function isCompetingClassProperty(name: string): boolean {
  return name !== 'class' && isClassPropertyName(name)
}

export function analyzeAttributeObjectEvidence(
  expression: VueExpression,
  mode: ClassStringMode = 'preserved',
): AttributeObjectClassEvidence {
  const object = resolveObjectLiteral(expression.ast)

  if (!object) {
    return {
      presence: 'unknown',
      evidence: createClassEvidence([], [], false),
      competingProperties: 'unknown',
    }
  }

  const { properties, complete } = collectObjectProperties(object)
  const classProperty = properties.find(({ name }) => name === 'class')

  const competingProperties: PropertyPresence = properties.some(({ name }) =>
    isCompetingClassProperty(name),
  )
    ? 'present'
    : complete
      ? 'absent'
      : 'unknown'

  if (!classProperty) {
    return {
      presence: complete ? 'absent' : 'unknown',
      evidence: createClassEvidence([], [], complete),
      competingProperties,
    }
  }

  const evidence = isExpression(classProperty.value)
    ? analyzeClassExpressionEvidence({ ...expression, ast: classProperty.value }, mode)
    : createClassEvidence([], [], false)

  return {
    presence: 'present',
    evidence: classProperty.uncertain
      ? createClassEvidence([], [...evidence.established, ...evidence.possible], false)
      : evidence,
    competingProperties,
  }
}
