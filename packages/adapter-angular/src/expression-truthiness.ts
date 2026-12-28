import { LiteralPrimitive, ParenthesizedExpression, type AST } from '@angular/compiler'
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
