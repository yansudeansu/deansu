import { NodeTypes } from '@vue/compiler-dom'
import type { DirectiveNode, ElementNode } from '@vue/compiler-dom'
import { resolveBindingName } from './binding-name.js'

type AuthoredProperty = ElementNode['props'][number]

export type ClassPropertyWrite =
  | {
      readonly kind: 'class'
      readonly properties: readonly AuthoredProperty[]
    }
  | {
      readonly kind: 'computed'
      readonly directive: DirectiveNode
      readonly name: string | undefined
    }
  | {
      readonly kind: 'competing'
      readonly property: AuthoredProperty
      readonly name: string
    }

export function isClassPropertyName(name: string): boolean {
  const normalized = name.replace(/^\^?\.?/, '').toLowerCase()

  return normalized === 'class' || normalized === 'classname'
}

/**
 * Consolidates ordinary class properties at their first authored
 * position while preserving computed and competing property writes.
 *
 * The supplied properties must belong to a single ordinary group.
 */
export function collectClassPropertyWrites(
  properties: readonly AuthoredProperty[],
): readonly ClassPropertyWrite[] {
  const writes: ClassPropertyWrite[] = []
  const classProperties: AuthoredProperty[] = []

  function addClass(property: AuthoredProperty): void {
    if (classProperties.length === 0) {
      writes.push({
        kind: 'class',
        properties: classProperties,
      })
    }

    classProperties.push(property)
  }

  for (const property of properties) {
    if (property.type === NodeTypes.ATTRIBUTE) {
      if (property.name === 'class') {
        addClass(property)
      } else if (isClassPropertyName(property.name)) {
        writes.push({ kind: 'competing', property, name: property.name })
      }

      continue
    }

    if (property.name !== 'bind' || !property.arg) {
      continue
    }

    const { name, computed } = resolveBindingName(property)

    if (computed || name === undefined) {
      writes.push({ kind: 'computed', directive: property, name })
      continue
    }

    if (name === 'class') {
      addClass(property)
    } else if (isClassPropertyName(name)) {
      writes.push({ kind: 'competing', property, name })
    }
  }

  return writes
}
