import type {
  PotentialStyleConflict,
  SelectorSpecificity,
  StyleConflictCandidate,
  StyleConflictComparison,
  StyleDeclaration,
  StyleRule,
} from '@deansu/contracts'

import { compareConditions } from './condition-overlap.js'
import {
  getAffectedProperties,
  getComparablePropertyName,
  getOverlappingProperties,
} from './property-overlap.js'
import { compareSelectorSubjects } from './selector-overlap.js'
import { compareSpecificities } from './specificity.js'

interface IndexedCandidate {
  readonly candidate: StyleConflictCandidate
  readonly position: number
}

function isSameDeclaration(first: StyleDeclaration, second: StyleDeclaration): boolean {
  return (
    first.location.uri === second.location.uri &&
    first.location.range.start.offset === second.location.range.start.offset &&
    first.location.range.end.offset === second.location.range.end.offset &&
    first.property === second.property
  )
}

function trimCssWhitespace(value: string): string {
  return value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '')
}

function hasSameValue(first: StyleDeclaration, second: StyleDeclaration): boolean {
  const property = getComparablePropertyName(first)

  if (property === undefined || property !== getComparablePropertyName(second)) {
    return false
  }

  return property.startsWith('--')
    ? first.value === second.value
    : trimCssWhitespace(first.value) === trimCssWhitespace(second.value)
}

function compareImportance(
  first: StyleDeclaration,
  second: StyleDeclaration,
): PotentialStyleConflict['importance'] {
  if (first.important === second.important) {
    return 'equal'
  }

  return first.important ? 'first' : 'second'
}

function compareSpecificity(
  first: SelectorSpecificity | undefined,
  second: SelectorSpecificity | undefined,
): StyleConflictComparison {
  if (first === undefined || second === undefined) {
    return 'unknown'
  }

  const comparison = compareSpecificities(first, second)

  if (comparison > 0) {
    return 'first'
  }

  if (comparison < 0) {
    return 'second'
  }

  return 'equal'
}

function compareCandidates(
  first: StyleConflictCandidate,
  second: StyleConflictCandidate,
): PotentialStyleConflict | undefined {
  if (
    isSameDeclaration(first.declaration, second.declaration) ||
    hasSameValue(first.declaration, second.declaration) ||
    compareSelectorSubjects(first.selector.subject, second.selector.subject) !== 'potential'
  ) {
    return undefined
  }

  const conditionOverlap = compareConditions(first.rule.conditions, second.rule.conditions)

  if (conditionOverlap === 'disjoint') {
    return undefined
  }

  const overlappingProperties = getOverlappingProperties(first.declaration, second.declaration)

  return {
    first,
    second,
    overlappingProperties,
    importance: compareImportance(first.declaration, second.declaration),
    specificity: compareSpecificity(first.selector.specificity, second.selector.specificity),
    conditionOverlap,
    evidence: {
      kind: 'inferred',
      reason: `Selectors may affect the same styling subject and declare overlapping properties: ${overlappingProperties.join(', ')}`,
      locations: [
        first.selector.location,
        first.declaration.location,
        second.selector.location,
        second.declaration.location,
      ],
    },
  }
}

/**
 * Identifies potentially competing declarations within normalized style rules.
 *
 * Findings do not establish selector matches, condition satisfaction,
 * cascade winners or computed-value differences.
 */
export function detectPotentialStyleConflicts(
  rules: readonly StyleRule[],
): readonly PotentialStyleConflict[] {
  const candidates = rules.flatMap((rule) =>
    rule.declarations.flatMap((declaration) => {
      const properties = getAffectedProperties(declaration)

      return properties.length === 0
        ? []
        : rule.selectors
            .filter((selector) => selector.subject !== undefined)
            .map((selector) => ({
              candidate: { rule, declaration, selector },
              properties,
            }))
    }),
  )

  const index = new Map<string, IndexedCandidate[]>()
  const conflicts: PotentialStyleConflict[] = []

  candidates.forEach(({ candidate, properties }, position) => {
    const previous = [
      ...new Set(properties.flatMap((property) => index.get(property) ?? [])),
    ].toSorted((first, second) => first.position - second.position)

    previous.forEach((entry) => {
      const conflict = compareCandidates(entry.candidate, candidate)

      if (conflict) {
        conflicts.push(conflict)
      }
    })

    const entry = { candidate, position }

    properties.forEach((property) => {
      const entries = index.get(property)

      if (entries) {
        entries.push(entry)
      } else {
        index.set(property, [entry])
      }
    })
  })

  return conflicts
}
