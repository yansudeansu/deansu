import type {
  ArrowFunctionExpression,
  FunctionDeclaration,
  FunctionExpression,
  Identifier,
  Node,
  TraversalAncestors,
} from '@babel/types'

type ComponentFunction = FunctionDeclaration | FunctionExpression | ArrowFunctionExpression

export interface FunctionComponentCandidate {
  readonly declaration: Node
  readonly implementation: ComponentFunction
  readonly name?: Identifier
}

function isComponentIdentifier(identifier: Identifier): boolean {
  return /^[A-Z]/.test(identifier.name)
}

export function getFunctionComponentCandidate(
  node: Node,
  ancestors: TraversalAncestors,
): FunctionComponentCandidate | undefined {
  const parent = ancestors.at(-1)?.node

  if (node.type === 'FunctionDeclaration') {
    if (node.generator || node.declare) {
      return undefined
    }

    if (node.id && isComponentIdentifier(node.id)) {
      return {
        declaration: node,
        implementation: node,
        name: node.id,
      }
    }

    if (!node.id && parent?.type === 'ExportDefaultDeclaration') {
      return {
        declaration: node,
        implementation: node,
      }
    }

    return undefined
  }

  if (
    (node.type !== 'FunctionExpression' && node.type !== 'ArrowFunctionExpression') ||
    node.generator
  ) {
    return undefined
  }

  if (
    parent?.type === 'VariableDeclarator' &&
    parent.init === node &&
    parent.id.type === 'Identifier' &&
    isComponentIdentifier(parent.id)
  ) {
    return {
      declaration: parent,
      implementation: node,
      name: parent.id,
    }
  }

  if (parent?.type === 'ExportDefaultDeclaration' && parent.declaration === node) {
    return {
      declaration: node,
      implementation: node,
      ...(node.type === 'FunctionExpression' && node.id ? { name: node.id } : {}),
    }
  }

  return undefined
}
