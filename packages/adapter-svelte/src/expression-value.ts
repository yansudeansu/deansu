import { classifyPrimitiveTruthiness } from '@deansu/adapter-utils'
import type { AST } from 'svelte/compiler'
import { unwrapExpression } from './expression.js'

type Expression = AST.ExpressionTag['expression']

export type ExpressionValue = 'truthy' | 'false' | 'other-falsy' | 'unknown'

const maxExpressionDepth = 64

export function classifyExpressionValue(node: Expression, depth = 0): ExpressionValue {
  if (depth >= maxExpressionDepth) {
    return 'unknown'
  }

  const unwrapped = unwrapExpression(node)

  if (unwrapped) {
    return classifyExpressionValue(unwrapped, depth + 1)
  }

  switch (node.type) {
    case 'Literal': {
      if (node.value === false) {
        return 'false'
      }

      if (node.value instanceof RegExp) {
        return 'truthy'
      }

      const truthiness = classifyPrimitiveTruthiness(node.value)

      return truthiness === 'falsy' ? 'other-falsy' : truthiness
    }

    case 'ArrayExpression':
    case 'ObjectExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
      return 'truthy'

    case 'TemplateLiteral':
      if (node.quasis.some((quasi) => quasi.value.cooked)) {
        return 'truthy'
      }

      return node.expressions.length === 0 ? 'other-falsy' : 'unknown'

    case 'UnaryExpression': {
      switch (node.operator) {
        case 'void':
          return 'other-falsy'

        case 'typeof':
          return 'truthy'

        case '!': {
          const value = classifyExpressionValue(node.argument, depth + 1)

          if (value === 'unknown') {
            return 'unknown'
          }

          return value === 'truthy' ? 'false' : 'truthy'
        }

        case '+':
        case '-':
          if (node.argument.type === 'Literal' && typeof node.argument.value === 'number') {
            return node.argument.value ? 'truthy' : 'other-falsy'
          }

          return 'unknown'

        default:
          return 'unknown'
      }
    }

    default:
      return 'unknown'
  }
}

export type ExpressionNullishness = 'nullish' | 'non-nullish' | 'unknown'

export function classifyExpressionNullishness(node: Expression, depth = 0): ExpressionNullishness {
  if (depth >= 64) {
    return 'unknown'
  }

  const unwrapped = unwrapExpression(node)

  if (unwrapped && unwrapped !== node) {
    return classifyExpressionNullishness(unwrapped, depth + 1)
  }

  switch (node.type) {
    case 'Literal':
      return node.value === null ? 'nullish' : 'non-nullish'

    case 'ArrayExpression':
    case 'ObjectExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'TemplateLiteral':
    case 'BinaryExpression':
    case 'UpdateExpression':
      return 'non-nullish'

    case 'UnaryExpression':
      return node.operator === 'void' ? 'nullish' : 'non-nullish'

    default:
      return 'unknown'
  }
}
