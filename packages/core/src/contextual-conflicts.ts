import type { StyleRule } from '@deansu/contracts'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  refineContextualStyleConflict,
  type ContextualStyleConflict,
} from './contextual-conflict.js'
import type {
  ContextualStylesheetAssociation,
  ContextualStylesheetOccurrence,
} from './contextual-stylesheets.js'
import { collectMarkupTargets } from './markup-context.js'
import { detectPotentialStyleConflicts } from './style-conflict.js'

export interface ContextualConflictAnalysis {
  readonly association: ContextualStylesheetAssociation
  readonly conflicts: readonly ContextualStyleConflict[]
}

/**
 * Refines potential conflicts within individual authored
 * markup interpretations.
 *
 * Excluded conflicts remain available as explanatory evidence.
 * Missing targets or stylesheet occurrences do not establish
 * project-wide non-use.
 */
export function collectContextualConflicts(
  associations: readonly ContextualStylesheetAssociation[],
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): readonly ContextualConflictAnalysis[] {
  return Object.freeze(
    associations.map((association) => {
      const occurrencesByRule = new Map<StyleRule, ContextualStylesheetOccurrence[]>()

      for (const occurrence of association.occurrences) {
        for (const rule of occurrence.occurrence.analysis.result.rules) {
          const existing = occurrencesByRule.get(rule)

          if (existing === undefined) {
            occurrencesByRule.set(rule, [occurrence])
          } else if (!existing.includes(occurrence)) {
            existing.push(occurrence)
          }
        }
      }

      const potentialConflicts = detectPotentialStyleConflicts([...occurrencesByRule.keys()])

      const targets = collectMarkupTargets(association.context)
      const conflicts: ContextualStyleConflict[] = []

      for (const conflict of potentialConflicts) {
        const firstOccurrences = occurrencesByRule.get(conflict.first.rule) ?? []
        const secondOccurrences = occurrencesByRule.get(conflict.second.rule) ?? []

        for (const first of firstOccurrences) {
          for (const second of secondOccurrences) {
            for (const target of targets) {
              conflicts.push(
                refineContextualStyleConflict(target, conflict, first, second, interpretations),
              )
            }
          }
        }
      }

      return Object.freeze({
        association,
        conflicts: Object.freeze(conflicts),
      })
    }),
  )
}
