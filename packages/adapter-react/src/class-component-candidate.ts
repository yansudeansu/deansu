import type { ClassMethod, Expression, Identifier, Node, TraversalAncestors } from '@babel/types'

export interface ClassComponentCandidate {
  readonly declaration: Node
  readonly implementation: ClassMethod
  readonly name?: Identifier
}

function isComponentSuperclass(node: Expression): boolean {
  if (node.type === 'Identifier') {
    return node.name === 'Component' || node.name === 'PureComponent'
  }

  return (
    node.type === 'MemberExpression' &&
    !node.computed &&
    node.object.type === 'Identifier' &&
    node.object.name === 'React' &&
    node.property.type === 'Identifier' &&
    (node.property.name === 'Component' || node.property.name === 'PureComponent')
  )
}

export function getClassComponentCandidate(
  node: Node,
  ancestors: TraversalAncestors,
): ClassComponentCandidate | undefined {
  if (
    (node.type !== 'ClassDeclaration' && node.type !== 'ClassExpression') ||
    !node.superClass ||
    !isComponentSuperclass(node.superClass)
  ) {
    return undefined
  }

  const implementation = node.body.body.find(
    (member): member is ClassMethod =>
      member.type === 'ClassMethod' &&
      member.kind === 'method' &&
      !member.static &&
      !member.computed &&
      !member.generator &&
      member.key.type === 'Identifier' &&
      member.key.name === 'render',
  )

  if (!implementation) {
    return undefined
  }

  const parent = ancestors.at(-1)?.node

  if (
    node.type === 'ClassExpression' &&
    parent?.type === 'VariableDeclarator' &&
    parent.init === node &&
    parent.id.type === 'Identifier' &&
    /^[A-Z]/.test(parent.id.name)
  ) {
    return {
      declaration: parent,
      implementation,
      name: parent.id,
    }
  }

  if (node.type === 'ClassDeclaration' && node.id && /^[A-Z]/.test(node.id.name)) {
    return {
      declaration: node,
      implementation,
      name: node.id,
    }
  }

  if (parent?.type === 'ExportDefaultDeclaration' && parent.declaration === node) {
    return {
      declaration: node,
      implementation,
      ...(node.id ? { name: node.id } : {}),
    }
  }

  return undefined
}
