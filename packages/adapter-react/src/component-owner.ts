import type { Node, TraversalAncestors } from '@babel/types'
import type { ComponentDeclaration, SourceLocation } from '@deansu/contracts'
import { isFunctionBoundary } from './component-evidence.js'

export function findComponentOwner(
  ancestors: TraversalAncestors,
  implementations: ReadonlyMap<Node, ComponentDeclaration>,
): SourceLocation | undefined {
  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const ancestor = ancestors[index]

    if (!ancestor) {
      continue
    }

    const { node, key } = ancestor
    const component = implementations.get(node)

    if (component) {
      return key === 'body' ? component.location : undefined
    }

    if (
      isFunctionBoundary(node) ||
      node.type === 'ClassDeclaration' ||
      node.type === 'ClassExpression'
    ) {
      return undefined
    }
  }

  return undefined
}
