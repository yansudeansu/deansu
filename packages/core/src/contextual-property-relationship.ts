import type { StyleDeclaration } from '@deansu/contracts'
import {
  getAffectedProperties,
  getAffectedPropertyNames,
  getComparablePropertyName,
} from './property-overlap.js'

export type ContextualPropertyRelationship = 'direct' | 'shorthand' | 'overlapping'

const physicalSides = ['top', 'right', 'bottom', 'left']
const logicalSides = ['block-start', 'block-end', 'inline-start', 'inline-end']

function getDirectionalPropertyFamily(
  property: string,
): { readonly family: string; readonly direction: 'physical' | 'logical' } | undefined {
  for (const family of ['margin', 'padding', 'inset']) {
    if (
      physicalSides.some((side) => property === (family === 'inset' ? side : `${family}-${side}`))
    ) {
      return { family, direction: 'physical' }
    }

    if (logicalSides.some((side) => property === `${family}-${side}`)) {
      return { family, direction: 'logical' }
    }
  }

  for (const component of ['width', 'style', 'color']) {
    if (physicalSides.some((side) => property === `border-${side}-${component}`)) {
      return { family: `border-${component}`, direction: 'physical' }
    }

    if (logicalSides.some((side) => property === `border-${side}-${component}`)) {
      return { family: `border-${component}`, direction: 'logical' }
    }
  }

  for (const prefix of ['', 'min-', 'max-']) {
    if (['width', 'height'].some((size) => property === `${prefix}${size}`)) {
      return { family: `${prefix}size`, direction: 'physical' }
    }

    if (['block-size', 'inline-size'].some((size) => property === `${prefix}${size}`)) {
      return { family: `${prefix}size`, direction: 'logical' }
    }
  }

  if (
    [
      'border-top-left-radius',
      'border-top-right-radius',
      'border-bottom-left-radius',
      'border-bottom-right-radius',
    ].includes(property)
  ) {
    return { family: 'border-radius', direction: 'physical' }
  }

  if (
    [
      'border-start-start-radius',
      'border-start-end-radius',
      'border-end-start-radius',
      'border-end-end-radius',
    ].includes(property)
  ) {
    return { family: 'border-radius', direction: 'logical' }
  }

  return undefined
}

function mayDirectionallyOverlap(first: string, second: string): boolean {
  const left = getDirectionalPropertyFamily(first)
  const right = getDirectionalPropertyFamily(second)

  return (
    left !== undefined &&
    right !== undefined &&
    left.family === right.family &&
    left.direction !== right.direction
  )
}

/**
 * Identifies known logical property semantics using the existing
 * directional property families and affected property catalog.
 *
 * This does not resolve writing mode, direction or property overlap.
 */
export function hasContextualLogicalProperty(property: string): boolean {
  if (property === 'all') {
    return false
  }

  return (
    getDirectionalPropertyFamily(property)?.direction === 'logical' ||
    getAffectedPropertyNames(property).some(
      (name) => getDirectionalPropertyFamily(name)?.direction === 'logical',
    )
  )
}

/**
 * Describes known property relationships without resolving computed values.
 *
 * Logical-to-physical mapping requires writing-mode and direction evidence.
 */
export function getContextualPropertyRelationship(
  declaration: StyleDeclaration,
  property: string,
): ContextualPropertyRelationship | undefined {
  const name = getComparablePropertyName(declaration)

  if (name === undefined) {
    return undefined
  }

  if (name === property) {
    return 'direct'
  }

  if (
    name === 'all' &&
    !property.startsWith('--') &&
    property !== 'direction' &&
    property !== 'unicode-bidi'
  ) {
    return 'overlapping'
  }

  const affected = getAffectedProperties(declaration)

  if (affected.includes(property)) {
    return 'shorthand'
  }

  const requestedProperties = getAffectedPropertyNames(property)

  if (
    affected.some((candidate) =>
      requestedProperties.some(
        (requested) => candidate === requested || mayDirectionallyOverlap(candidate, requested),
      ),
    )
  ) {
    return 'overlapping'
  }

  return undefined
}
