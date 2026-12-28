import type { AST } from 'svelte/compiler'

type Expression = AST.ExpressionTag['expression']

interface ExpressionWrapper {
  readonly type:
    | 'TSAsExpression'
    | 'TSSatisfiesExpression'
    | 'TSNonNullExpression'
    | 'TSTypeAssertion'
    | 'ParenthesizedExpression'
  readonly expression: Expression
}

function isExpressionWrapper(node: unknown): node is ExpressionWrapper {
  if (typeof node !== 'object' || node === null || !('type' in node) || !('expression' in node)) {
    return false
  }

  switch (node.type) {
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
    case 'ParenthesizedExpression':
      return (
        typeof node.expression === 'object' &&
        node.expression !== null &&
        'type' in node.expression &&
        typeof node.expression.type === 'string'
      )

    default:
      return false
  }
}

export function unwrapExpression(node: unknown): Expression | undefined {
  return isExpressionWrapper(node) ? node.expression : undefined
}
