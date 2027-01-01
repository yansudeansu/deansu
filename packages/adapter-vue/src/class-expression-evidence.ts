import type { Node } from '@babel/types'
import { createClassEvidence, mergeAlternativeClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { analyzeClassObjectEvidence } from './class-object-evidence.js'
import { analyzeClassStringEvidence, type ClassStringMode } from './class-string-evidence.js'
import { evaluateExpressionTruthiness } from './expression-truthiness.js'
import type { VueExpression } from './expression.js'

const maxExpressionDepth = 64
const maxExpressionVisits = 1024

function isArrayLiteral(node: Node, depth = 0): boolean {
  if (depth >= maxExpressionDepth) {
    return false
  }

  switch (node.type) {
    case 'ArrayExpression':
      return true

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      return isArrayLiteral(node.expression, depth + 1)

    default:
      return false
  }
}

function evaluateNullishness(node: Node, depth = 0): 'nullish' | 'non-nullish' | 'unknown' {
  if (depth >= maxExpressionDepth) {
    return 'unknown'
  }

  switch (node.type) {
    case 'NullLiteral':
      return 'nullish'

    case 'StringLiteral':
    case 'BooleanLiteral':
    case 'NumericLiteral':
    case 'BigIntLiteral':
    case 'TemplateLiteral':
    case 'ArrayExpression':
    case 'ObjectExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'RegExpLiteral':
      return 'non-nullish'

    case 'UnaryExpression':
      return node.operator === 'void' ? 'nullish' : 'non-nullish'

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      return evaluateNullishness(node.expression, depth + 1)

    default:
      return 'unknown'
  }
}

export function analyzeClassExpressionEvidence(
  expression: VueExpression,
  mode: ClassStringMode = 'normalized',
): MarkupClassEvidence {
  let visits = 0

  function visit(node: Node, depth: number, stringMode: ClassStringMode): MarkupClassEvidence {
    if (depth >= maxExpressionDepth || visits >= maxExpressionVisits) {
      return createClassEvidence([], [], false)
    }

    visits += 1

    switch (node.type) {
      case 'StringLiteral':
      case 'TemplateLiteral':
      case 'BinaryExpression':
        return analyzeClassStringEvidence(node, expression, stringMode)

      case 'ArrayExpression': {
        const established: string[] = []
        const possible: string[] = []
        let complete = true

        for (const element of node.elements) {
          if (!element) {
            continue
          }

          if (visits >= maxExpressionVisits) {
            complete = false
            break
          }

          const evidence = visit(element, depth + 1, 'normalized')

          established.push(...evidence.established)
          possible.push(...evidence.possible)
          complete = complete && evidence.complete
        }

        return createClassEvidence(established, possible, complete)
      }

      case 'SpreadElement':
        return isArrayLiteral(node.argument)
          ? visit(node.argument, depth + 1, 'normalized')
          : createClassEvidence([], [], false)

      case 'ObjectExpression':
        return analyzeClassObjectEvidence(node)

      case 'ConditionalExpression': {
        const truthiness = evaluateExpressionTruthiness(node.test)

        if (truthiness === 'truthy') {
          return visit(node.consequent, depth + 1, stringMode)
        }

        if (truthiness === 'falsy') {
          return visit(node.alternate, depth + 1, stringMode)
        }

        return mergeAlternativeClassEvidence([
          visit(node.consequent, depth + 1, stringMode),
          visit(node.alternate, depth + 1, stringMode),
        ])
      }

      case 'LogicalExpression': {
        if (node.operator === '??') {
          const nullishness = evaluateNullishness(node.left)

          if (nullishness === 'nullish') {
            return visit(node.right, depth + 1, stringMode)
          }

          if (nullishness === 'non-nullish') {
            return visit(node.left, depth + 1, stringMode)
          }

          return mergeAlternativeClassEvidence([
            visit(node.left, depth + 1, stringMode),
            visit(node.right, depth + 1, stringMode),
          ])
        }

        const truthiness = evaluateExpressionTruthiness(node.left)

        if (node.operator === '&&') {
          if (truthiness === 'falsy') {
            return stringMode === 'preserved'
              ? visit(node.left, depth + 1, stringMode)
              : createClassEvidence([], [], true)
          }

          if (truthiness === 'truthy') {
            return visit(node.right, depth + 1, stringMode)
          }

          return mergeAlternativeClassEvidence([
            stringMode === 'preserved'
              ? createClassEvidence([], ['false', '0', 'NaN'], true)
              : createClassEvidence([], [], true),
            visit(node.right, depth + 1, stringMode),
          ])
        }

        if (truthiness === 'truthy') {
          return visit(node.left, depth + 1, stringMode)
        }

        if (truthiness === 'falsy') {
          return visit(node.right, depth + 1, stringMode)
        }

        return mergeAlternativeClassEvidence([
          visit(node.left, depth + 1, stringMode),
          visit(node.right, depth + 1, stringMode),
        ])
      }

      case 'UnaryExpression':
        if (stringMode === 'preserved' && node.operator !== 'typeof') {
          if (node.operator === 'void') {
            return createClassEvidence([], [], true)
          }

          if (node.operator === '!') {
            const truthiness = evaluateExpressionTruthiness(node.argument)

            return truthiness === 'unknown'
              ? createClassEvidence([], ['false'], true)
              : createClassEvidence(truthiness === 'truthy' ? ['false'] : [], [], true)
          }

          if (node.operator === 'delete') {
            return createClassEvidence([], ['false'], true)
          }

          return createClassEvidence([], ['0', 'NaN'], true)
        }

        return node.operator === 'typeof'
          ? createClassEvidence(
              [],
              [
                'undefined',
                'object',
                'boolean',
                'number',
                'bigint',
                'string',
                'symbol',
                'function',
              ],
              true,
            )
          : createClassEvidence([], [], true)

      case 'BooleanLiteral':
        return createClassEvidence(
          stringMode === 'preserved' && !node.value ? ['false'] : [],
          [],
          true,
        )

      case 'NumericLiteral':
      case 'BigIntLiteral':
        return createClassEvidence(
          stringMode === 'preserved' && evaluateExpressionTruthiness(node) === 'falsy' ? ['0'] : [],
          [],
          true,
        )

      case 'NullLiteral':
        return createClassEvidence([], [], true)

      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
        return visit(node.expression, depth + 1, stringMode)

      default:
        return createClassEvidence([], [], false)
    }
  }

  return visit(expression.ast, 0, mode)
}
