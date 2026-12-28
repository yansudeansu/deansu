import type { Node, TraversalAncestors } from '@babel/types'

export function isFunctionBoundary(node: Node): boolean {
  switch (node.type) {
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
    case 'ObjectMethod':
    case 'ClassMethod':
    case 'ClassPrivateMethod':
      return true

    default:
      return false
  }
}

export function findJSXReturningFunction(ancestors: TraversalAncestors): Node | undefined {
  let hasReturn = false

  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const ancestor = ancestors[index]

    if (!ancestor) {
      continue
    }

    const { node, key } = ancestor

    if (isFunctionBoundary(node)) {
      if (
        node.type === 'ArrowFunctionExpression' &&
        key === 'body' &&
        node.body.type !== 'BlockStatement'
      ) {
        return node
      }

      return hasReturn && key === 'body' ? node : undefined
    }

    if (node.type === 'ReturnStatement' && key === 'argument') {
      hasReturn = true
      continue
    }

    if (hasReturn) {
      continue
    }

    switch (node.type) {
      case 'ConditionalExpression':
        if (key !== 'consequent' && key !== 'alternate') {
          return undefined
        }
        break

      case 'LogicalExpression':
        if (key !== 'right') {
          return undefined
        }
        break

      case 'ArrayExpression':
      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
        break

      default:
        return undefined
    }
  }

  return undefined
}
