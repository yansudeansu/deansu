import type { Node } from '@babel/types'
import { classifyPrimitiveTruthiness, type ExpressionTruthiness } from '@deansu/adapter-utils'
import { resolveClassStringValue } from './class-string-value.js'

const maxExpressionDepth = 64

export function evaluateExpressionTruthiness(node: Node, depth = 0): ExpressionTruthiness {
  if (depth >= maxExpressionDepth) {
    return 'unknown'
  }

  switch (node.type) {
    case 'NullLiteral':
      return 'falsy'

    case 'BooleanLiteral':
    case 'NumericLiteral':
    case 'StringLiteral':
      return classifyPrimitiveTruthiness(node.value)

    case 'BigIntLiteral':
      try {
        return BigInt(node.value) === 0n ? 'falsy' : 'truthy'
      } catch {
        return 'unknown'
      }

    case 'ArrayExpression':
    case 'ObjectExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'RegExpLiteral':
      return 'truthy'

    case 'TemplateLiteral':
    case 'BinaryExpression': {
      const value = resolveClassStringValue(node)

      return value === undefined ? 'unknown' : classifyPrimitiveTruthiness(value)
    }

    case 'UnaryExpression': {
      if (node.operator === 'typeof') {
        return 'truthy'
      }

      if (node.operator === 'void') {
        return 'falsy'
      }

      if (node.operator === '!') {
        const truthiness = evaluateExpressionTruthiness(node.argument, depth + 1)

        return truthiness === 'unknown' ? 'unknown' : truthiness === 'truthy' ? 'falsy' : 'truthy'
      }

      if (
        (node.operator === '+' || node.operator === '-') &&
        node.argument.type === 'NumericLiteral'
      ) {
        return classifyPrimitiveTruthiness(node.argument.value)
      }

      return 'unknown'
    }

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      return evaluateExpressionTruthiness(node.expression, depth + 1)

    default:
      return 'unknown'
  }
}
