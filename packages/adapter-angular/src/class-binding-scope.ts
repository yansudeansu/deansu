import type { Node, ObjectExpression } from '@babel/types'
import type { ComponentImports } from './component-imports.js'
import { resolveMetadataProperty } from './metadata-property.js'

export type ClassBindingScope = 'native' | 'ng-class' | 'unknown'

function isNgClassImport(node: Node | null, imports: ComponentImports): boolean {
  if (node?.type === 'Identifier') {
    return imports.ngClass.has(node.name)
  }

  return (
    node?.type === 'MemberExpression' &&
    !node.computed &&
    node.object.type === 'Identifier' &&
    node.property.type === 'Identifier' &&
    node.property.name === 'NgClass' &&
    imports.commonNamespaces.has(node.object.name)
  )
}

function isAbsentOrEmptyArray(metadata: ObjectExpression, name: string): boolean {
  const resolution = resolveMetadataProperty(metadata, name)

  if (resolution.status === 'absent') {
    return true
  }

  return (
    resolution.status === 'resolved' &&
    resolution.property.value.type === 'ArrayExpression' &&
    resolution.property.value.elements.length === 0
  )
}

/**
 * Establishes class binding semantics for a bounded,
 * explicitly standalone component compilation scope.
 *
 * Unknown imports and directive metadata are not interpreted
 * as evidence that directive interception is absent.
 */
export function resolveClassBindingScope(
  metadata: ObjectExpression,
  imports: ComponentImports,
): ClassBindingScope {
  const standalone = resolveMetadataProperty(metadata, 'standalone')

  if (
    standalone.status !== 'resolved' ||
    standalone.property.value.type !== 'BooleanLiteral' ||
    !standalone.property.value.value
  ) {
    return 'unknown'
  }

  if (!isAbsentOrEmptyArray(metadata, 'hostDirectives')) {
    return 'unknown'
  }

  const resolution = resolveMetadataProperty(metadata, 'imports')

  if (resolution.status === 'absent') {
    return 'native'
  }

  if (resolution.status !== 'resolved' || resolution.property.value.type !== 'ArrayExpression') {
    return 'unknown'
  }

  const { elements } = resolution.property.value

  if (elements.length === 0) {
    return 'native'
  }

  const entry = elements[0]

  return elements.length === 1 && entry !== undefined && isNgClassImport(entry, imports)
    ? 'ng-class'
    : 'unknown'
}
