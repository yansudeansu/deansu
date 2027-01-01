import type { Node } from '@babel/types'

const maxExpressionDepth = 64
const maxExpressionVisits = 1024
const maxStringLength = 65536

export function resolveClassStringValue(node: Node): string | undefined {
  let visits = 0

  function visit(node: Node, depth: number): string | undefined {
    if (depth >= maxExpressionDepth) {
      return undefined
    }

    visits += 1

    if (visits > maxExpressionVisits) {
      return undefined
    }

    switch (node.type) {
      case 'StringLiteral':
        return node.value.length <= maxStringLength ? node.value : undefined

      case 'TemplateLiteral': {
        if (node.quasis.length !== node.expressions.length + 1) {
          return undefined
        }

        let result = ''

        for (const [index, quasi] of node.quasis.entries()) {
          if (typeof quasi.value.cooked !== 'string') {
            return undefined
          }

          result += quasi.value.cooked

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
        if (node.operator !== '+') {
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

      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
        return visit(node.expression, depth + 1)

      default:
        return undefined
    }
  }

  return visit(node, 0)
}
