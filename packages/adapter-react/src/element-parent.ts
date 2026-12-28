import type { JSXElement, TraversalAncestors } from '@babel/types'

export function findJSXParent(ancestors: TraversalAncestors): JSXElement | undefined {
  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const ancestor = ancestors[index]

    if (!ancestor) {
      continue
    }

    const { node, key } = ancestor

    if (node.type === 'JSXElement' && key === 'children') {
      return node
    }

    if (node.type === 'JSXFragment' && key === 'children') {
      continue
    }

    if (node.type === 'JSXExpressionContainer' && key === 'expression') {
      continue
    }

    return undefined
  }

  return undefined
}
