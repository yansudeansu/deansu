import type { JSXElement, JSXFragment, Node, TraversalAncestors } from '@babel/types'
import type { MarkupElement, MarkupStructuralEvidence } from '@deansu/contracts'

function isNativeElement(node: JSXElement): boolean {
  const name = node.openingElement.name

  return name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name) && !name.name.includes('-')
}

function hasSupportedChildren(node: JSXElement): boolean {
  if (
    node.openingElement.attributes.some(
      (attribute) =>
        attribute.type === 'JSXSpreadAttribute' ||
        (attribute.name.type === 'JSXIdentifier' &&
          ['children', 'dangerouslySetInnerHTML'].includes(attribute.name.name)),
    )
  ) {
    return false
  }

  return hasSupportedChildSequence(node.children)
}

function hasSupportedChildSequence(
  children: JSXElement['children'] | JSXFragment['children'],
): boolean {
  return children.every((child) => {
    switch (child.type) {
      case 'JSXText':
        return true
      case 'JSXElement':
        return isNativeElement(child)
      case 'JSXFragment':
        return hasSupportedChildSequence(child.children)
      case 'JSXExpressionContainer':
        return child.expression.type === 'JSXEmptyExpression'
      default:
        return false
    }
  })
}

export function resolveStructuralEvidence(
  node: JSXElement,
  element: MarkupElement,
  ancestors: TraversalAncestors,
  implementations: ReadonlyMap<Node, unknown> = new Map(),
): MarkupStructuralEvidence {
  let conditional = false
  let unresolved = element.identity !== 'native'
  let parent: MarkupStructuralEvidence['parent'] = 'unknown'
  let direct = true
  let recognizedReturn = false
  let returned = false
  let simpleReturnBlock = false

  ancestry: for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const ancestor = ancestors[index]

    if (!ancestor) {
      continue
    }

    const { node: enclosing, key } = ancestor

    switch (enclosing.type) {
      case 'JSXElement':
        if (key !== 'children' || !isNativeElement(enclosing)) {
          unresolved = true
        } else if (direct && !unresolved) {
          parent = 'established'
        }

        direct = false
        break

      case 'JSXFragment':
        if (key !== 'children') {
          unresolved = true
        }
        break

      case 'JSXExpressionContainer':
        if (key !== 'expression') {
          unresolved = true
        }
        break

      case 'ConditionalExpression':
        if (key === 'consequent' || key === 'alternate') {
          conditional = true
        } else {
          unresolved = true
        }

        direct = false
        break

      case 'LogicalExpression':
        if (key === 'right') {
          conditional = true
        } else {
          unresolved = true
        }

        direct = false
        break

      case 'ReturnStatement':
        returned = key === 'argument'
        unresolved ||= !returned
        direct = false
        break

      case 'BlockStatement':
        simpleReturnBlock =
          returned &&
          key === 'body' &&
          enclosing.body.length === 1 &&
          enclosing.body[0]?.type === 'ReturnStatement'

        unresolved ||= !simpleReturnBlock
        direct = false
        break

      case 'ArrowFunctionExpression':
      case 'FunctionExpression':
      case 'FunctionDeclaration':
      case 'ObjectMethod':
      case 'ClassMethod':
        recognizedReturn =
          implementations.has(enclosing) &&
          key === 'body' &&
          (simpleReturnBlock ||
            (enclosing.type === 'ArrowFunctionExpression' &&
              enclosing.body.type !== 'BlockStatement'))

        break ancestry

      default:
        unresolved = true
        direct = false
    }
  }

  unresolved ||= !recognizedReturn

  return {
    presence: unresolved ? 'unknown' : conditional ? 'conditional' : 'established',
    multiplicity: unresolved ? 'unknown' : 'single',
    parent,
    children:
      element.identity === 'native' && hasSupportedChildren(node) ? 'established' : 'unknown',
  }
}
