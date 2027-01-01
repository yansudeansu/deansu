import type { AST } from 'svelte/compiler'
import { unwrapExpression } from './expression.js'

type Expression = AST.ExpressionTag['expression']

const maxExpressionDepth = 64
const maxExpressionVisits = 1024
const maxStringLength = 65536

export function resolveClassStringValue(expression: Expression): string | undefined {
  let visits = 0

  function visit(node: Expression, depth: number): string | undefined {
    visits += 1

    if (depth >= maxExpressionDepth || visits > maxExpressionVisits) {
      return undefined
    }

    const unwrapped = unwrapExpression(node)

    if (unwrapped) {
      return visit(unwrapped, depth + 1)
    }

    switch (node.type) {
      case 'Literal':
        return typeof node.value === 'string' && node.value.length <= maxStringLength
          ? node.value
          : undefined

      case 'TemplateLiteral': {
        let result = ''

        for (const [index, quasi] of node.quasis.entries()) {
          const cooked = quasi.value.cooked

          if (typeof cooked !== 'string') {
            return undefined
          }

          result += cooked

          const substitution = node.expressions[index]

          if (substitution) {
            const value = visit(substitution, depth + 1)

            if (value === undefined) {
              return undefined
            }

            result += value
          }

          if (result.length > maxStringLength) {
            return undefined
          }
        }

        return result
      }

      case 'BinaryExpression': {
        if (node.operator !== '+' || node.left.type === 'PrivateIdentifier') {
          return undefined
        }

        const left = visit(node.left, depth + 1)
        const right = visit(node.right, depth + 1)

        if (
          left === undefined ||
          right === undefined ||
          left.length + right.length > maxStringLength
        ) {
          return undefined
        }

        return left + right
      }

      default:
        return undefined
    }
  }

  return visit(expression, 0)
}
