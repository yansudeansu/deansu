import { LiteralPrimitive, ParenthesizedExpression, type AST } from '@angular/compiler'

export type ExpressionTruthiness = 'truthy' | 'falsy' | 'unknown'

const maxExpressionDepth = 64

export function classifyExpressionTruthiness(expression: AST): ExpressionTruthiness {
  let current = expression
  let depth = 0

  while (current instanceof ParenthesizedExpression) {
    if (depth >= maxExpressionDepth) {
      return 'unknown'
    }

    current = current.expression
    depth++
  }

  if (current instanceof LiteralPrimitive) {
    return current.value ? 'truthy' : 'falsy'
  }

  return 'unknown'
}
