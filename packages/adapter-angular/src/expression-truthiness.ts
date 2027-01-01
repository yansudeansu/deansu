import { Binary, LiteralPrimitive, ParenthesizedExpression, type AST } from '@angular/compiler'
import { classifyPrimitiveTruthiness, type ExpressionTruthiness } from '@deansu/adapter-utils'

export type { ExpressionTruthiness } from '@deansu/adapter-utils'

const maxExpressionDepth = 64

export function classifyExpressionTruthiness(expression: AST): ExpressionTruthiness {
  let current = expression
  let depth = 0

  while (current instanceof ParenthesizedExpression) {
    if (depth >= maxExpressionDepth) {
      return 'unknown'
    }

    current = current.expression
    depth += 1
  }

  if (current instanceof LiteralPrimitive) {
    return classifyPrimitiveTruthiness(current.value)
  }

  return 'unknown'
}

function classifyNullishness(
  expression: AST,
  depth: number,
): 'nullish' | 'non-nullish' | 'unknown' {
  if (depth >= maxExpressionDepth) {
    return 'unknown'
  }

  if (expression instanceof ParenthesizedExpression) {
    return classifyNullishness(expression.expression, depth + 1)
  }

  if (expression instanceof LiteralPrimitive) {
    return expression.value == null ? 'nullish' : 'non-nullish'
  }

  return 'unknown'
}

/**
 * Selects the returned operand when a logical expression's
 * left-hand value can be classified statically.
 */
export function selectLogicalOperand(
  expression: Binary,
  depth: number,
): 'left' | 'right' | 'unknown' {
  if (depth >= maxExpressionDepth) {
    return 'unknown'
  }

  if (expression.operation === '??') {
    const nullishness = classifyNullishness(expression.left, depth + 1)

    return nullishness === 'unknown' ? 'unknown' : nullishness === 'nullish' ? 'right' : 'left'
  }

  if (expression.operation !== '&&' && expression.operation !== '||') {
    return 'unknown'
  }

  const truthiness = classifyExpressionTruthiness(expression.left)

  if (truthiness === 'unknown') {
    return 'unknown'
  }

  const selectsRight =
    expression.operation === '&&' ? truthiness === 'truthy' : truthiness === 'falsy'

  return selectsRight ? 'right' : 'left'
}
