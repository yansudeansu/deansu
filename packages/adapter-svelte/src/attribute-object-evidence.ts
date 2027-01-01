import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import {
  analyzeClassExpressionEvidence,
  type ClassExpressionNormalization,
} from './class-expression-evidence.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'
import type { SvelteSource } from './source.js'

type Expression = AST.ExpressionTag['expression']

type PropertyPresence = 'absent' | 'present' | 'unknown'

export interface AttributeObjectClassEvidence {
  readonly presence: PropertyPresence
  readonly evidence: MarkupClassEvidence
  readonly competingProperties: PropertyPresence
}

function isCompetingClassProperty(name: string): boolean {
  const normalized = name.toLowerCase()

  return name !== 'class' && (normalized === 'class' || normalized === 'classname')
}

export function analyzeAttributeObjectEvidence(
  expression: Expression,
  source: SvelteSource,
  normalization: ClassExpressionNormalization = 'direct',
): AttributeObjectClassEvidence {
  const object = resolveObjectLiteral(expression)

  if (!object) {
    return {
      presence: 'unknown',
      evidence: createClassEvidence([], [], false),
      competingProperties: 'unknown',
    }
  }

  const result = collectObjectProperties(object)
  const entry = result.properties.find((property) => property.name === 'class')
  const competingProperties = result.properties.some((property) =>
    isCompetingClassProperty(property.name),
  )
    ? 'present'
    : result.complete
      ? 'absent'
      : 'unknown'

  if (!entry) {
    return {
      presence: result.complete ? 'absent' : 'unknown',
      evidence: createClassEvidence([], [], result.complete),
      competingProperties,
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
      presence: 'present',
      evidence: createClassEvidence([], [], false),
      competingProperties,
    }
  }

  const evidence = analyzeClassExpressionEvidence(value, source, normalization)

  return {
    presence: 'present',
    evidence: entry.uncertain
      ? createClassEvidence([], [...evidence.established, ...evidence.possible], false)
      : evidence,
    competingProperties,
  }
}
