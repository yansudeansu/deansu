import type { AST } from 'svelte/compiler'
import { resolveClassStringValue } from './class-string-value.js'
import { classifyExpressionValue } from './expression-value.js'
import { unwrapExpression } from './expression.js'

type Expression = AST.ExpressionTag['expression']

const maxExpressionDepth = 64
const maxExpressionVisits = 1024
const maxStringLength = 65536

export function resolveInterpolationValue(expression: Expression): string | undefined {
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
      case 'Literal': {
        const { value } = node

        if (value === null) {
          return ''
        }

        if (
          typeof value === 'string' ||
          typeof value === 'number' ||
          typeof value === 'boolean' ||
          typeof value === 'bigint'
        ) {
          const result = String(value)

          return result.length <= maxStringLength ? result : undefined
        }

        return undefined
      }

      case 'TemplateLiteral':
      case 'BinaryExpression':
        return resolveClassStringValue(node)

      case 'UnaryExpression': {
        if (node.operator === 'void') {
          return ''
        }

        if (node.operator === '!') {
          const value = classifyExpressionValue(node.argument)

          return value === 'unknown' ? undefined : value === 'truthy' ? 'false' : 'true'
        }

        return undefined
      }

      case 'ArrayExpression': {
        const values: string[] = []
        let length = 0

        for (const element of node.elements) {
          if (visits >= maxExpressionVisits) {
            return undefined
          }

          let value: string | undefined

          if (!element) {
            visits += 1
            value = ''
          } else if (element.type === 'SpreadElement') {
            return undefined
          } else {
            value = visit(element, depth + 1)
          }

          if (value === undefined) {
            return undefined
          }

          length += value.length + (values.length > 0 ? 1 : 0)

          if (length > maxStringLength) {
            return undefined
          }

          values.push(value)
        }

        return values.join(',')
      }

      case 'ConditionalExpression': {
        const condition = classifyExpressionValue(node.test)

        if (condition === 'unknown') {
          const consequent = visit(node.consequent, depth + 1)
          const alternate = visit(node.alternate, depth + 1)

          return consequent === alternate ? consequent : undefined
        }

        return visit(condition === 'truthy' ? node.consequent : node.alternate, depth + 1)
      }

      default:
        return undefined
    }
  }

  return visit(expression, 0)
}
