import type { JSXIdentifier, JSXMemberExpression, JSXNamespacedName } from '@babel/types'

type JSXName = JSXIdentifier | JSXMemberExpression | JSXNamespacedName

export function getJSXName(node: JSXName): string {
  switch (node.type) {
    case 'JSXIdentifier':
      return node.name

    case 'JSXMemberExpression':
      return `${getJSXName(node.object)}.${node.property.name}`

    case 'JSXNamespacedName':
      return `${node.namespace.name}:${node.name.name}`
  }
}

export function isPotentialComponentName(node: JSXName): boolean {
  switch (node.type) {
    case 'JSXIdentifier':
      return /^[A-Z]/.test(node.name) && !node.name.includes('-')

    case 'JSXMemberExpression':
      return true

    case 'JSXNamespacedName':
      return false
  }
}
