import {
  analyzeStringCompositionEvidence,
  createClassEvidence,
  type StringValueFragment,
} from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import {
  analyzeClassExpressionEvidence,
  type ClassExpressionNormalization,
} from './class-expression-evidence.js'
import { resolveInterpolationValue } from './interpolation-value.js'
import type { SvelteSource } from './source.js'

const maxFragments = 1024
const maxStringLength = 65536

type ClassAttributeValueMode = 'normalized' | 'coerced'

export function analyzeClassAttributeEvidence(
  attribute: AST.Attribute,
  source: SvelteSource,
  normalization: ClassExpressionNormalization = 'direct',
  valueMode: ClassAttributeValueMode = 'normalized',
): MarkupClassEvidence {
  const value = attribute.value

  if (value === true) {
    return createClassEvidence([], [], true)
  }

  const nodes = Array.isArray(value) ? value : [value]
  const singleExpression =
    nodes.length === 1 && nodes[0]?.type === 'ExpressionTag' ? nodes[0].expression : undefined

  if (singleExpression && valueMode === 'normalized') {
    return analyzeClassExpressionEvidence(singleExpression, source, normalization)
  }

  if (nodes.length > maxFragments) {
    return createClassEvidence([], [], false)
  }

  const fragments: StringValueFragment[] = []
  let length = 0

  for (const node of nodes) {
    const resolved = node.type === 'Text' ? node.data : resolveInterpolationValue(node.expression)

    if (resolved === undefined) {
      fragments.push({ kind: 'unknown' })
      continue
    }

    length += resolved.length

    if (length > maxStringLength) {
      return createClassEvidence([], [], false)
    }

    fragments.push({ kind: 'known', value: resolved })
  }

  return analyzeStringCompositionEvidence(fragments)
}
