import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { DirectiveNode, ElementNode } from '@vue/compiler-dom'
import { analyzeClassExpressionEvidence } from './class-expression-evidence.js'
import { normalizedClassEvidence } from './class-normalization.js'
import type { ClassStringMode } from './class-string-evidence.js'
import { parseVueExpression, type VueExpression } from './expression.js'
import type { VueSource } from './source.js'

type AuthoredProperty = ElementNode['props'][number]

export function readBindingExpression(
  directive: DirectiveNode,
  source: VueSource,
): VueExpression | undefined {
  const expression = directive.exp

  if (!expression || expression.type !== NodeTypes.SIMPLE_EXPRESSION) {
    return undefined
  }

  const { start, end } = expression.loc

  return parseVueExpression(source.read(start.offset, end.offset), start.offset, source)
}

export function analyzeClassPropertyEvidence(
  property: AuthoredProperty,
  source: VueSource,
  mode: ClassStringMode,
): MarkupClassEvidence {
  if (property.type === NodeTypes.ATTRIBUTE) {
    const value = property.value?.content ?? ''

    return mode === 'normalized'
      ? normalizedClassEvidence(value)
      : createClassEvidence([value], [], true)
  }

  const expression = readBindingExpression(property, source)

  return expression
    ? analyzeClassExpressionEvidence(expression, mode)
    : createClassEvidence([], [], false)
}
