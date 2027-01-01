import type { JSXElement, TraversalAncestors } from '@babel/types'
import { resolveElementIdentity } from './class-evidence.js'

const html = 'http://www.w3.org/1999/xhtml'
const svg = 'http://www.w3.org/2000/svg'
const mathml = 'http://www.w3.org/1998/Math/MathML'

function resolveNativeNamespace(
  node: JSXElement,
  inherited: string | undefined,
): string | undefined {
  if (resolveElementIdentity(node.openingElement) !== 'native') {
    return undefined
  }

  const name = node.openingElement.name

  if (name.type !== 'JSXIdentifier') {
    return undefined
  }

  if (inherited === undefined || inherited === html) {
    if (name.name === 'svg') {
      return svg
    }

    if (name.name === 'math') {
      return mathml
    }
  }

  return inherited
}

export function resolveElementNamespace(
  node: JSXElement,
  ancestors: TraversalAncestors,
): string | undefined {
  let inherited: string | undefined

  for (const ancestor of ancestors) {
    const { node: enclosing, key } = ancestor

    if (enclosing.type === 'JSXElement') {
      if (key !== 'children') {
        inherited = undefined
        continue
      }

      inherited = resolveNativeNamespace(enclosing, inherited)

      const name = enclosing.openingElement.name

      if (inherited === svg && name.type === 'JSXIdentifier' && name.name === 'foreignObject') {
        inherited = html
      }
    } else if (
      enclosing.type !== 'JSXFragment' &&
      enclosing.type !== 'JSXExpressionContainer' &&
      enclosing.type !== 'ConditionalExpression' &&
      enclosing.type !== 'LogicalExpression'
    ) {
      inherited = undefined
    }
  }

  return resolveNativeNamespace(node, inherited)
}
