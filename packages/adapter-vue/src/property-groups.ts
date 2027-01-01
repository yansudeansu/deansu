import { NodeTypes } from '@vue/compiler-dom'
import type { DirectiveNode, ElementNode } from '@vue/compiler-dom'

type AuthoredProperty = ElementNode['props'][number]

export type PropertyGroup =
  | {
      readonly kind: 'properties'
      readonly properties: readonly AuthoredProperty[]
    }
  | {
      readonly kind: 'binding'
      readonly directive: DirectiveNode
    }
  | {
      readonly kind: 'events'
      readonly directive: DirectiveNode
    }

function isEventGroup(directive: DirectiveNode): boolean {
  return (
    directive.name === 'on' &&
    (!directive.arg ||
      directive.arg.type !== NodeTypes.SIMPLE_EXPRESSION ||
      !directive.arg.isStatic)
  )
}

/**
 * Preserves authored property groups around object-wide bindings
 * and dynamic event bindings.
 *
 * Property deduplication and value interpretation are performed
 * separately without modifying the authored AST.
 */
export function collectPropertyGroups(element: ElementNode): readonly PropertyGroup[] {
  const groups: PropertyGroup[] = []
  let properties: AuthoredProperty[] = []

  function flushProperties(): void {
    if (properties.length > 0) {
      groups.push({ kind: 'properties', properties })
      properties = []
    }
  }

  for (const property of element.props) {
    if (property.type === NodeTypes.DIRECTIVE) {
      if (property.name === 'bind' && !property.arg) {
        flushProperties()
        groups.push({ kind: 'binding', directive: property })
        continue
      }

      if (isEventGroup(property)) {
        flushProperties()
        groups.push({ kind: 'events', directive: property })
        continue
      }

      if (property.name !== 'bind' && property.name !== 'on') {
        continue
      }
    }

    properties.push(property)
  }

  flushProperties()

  return groups
}
