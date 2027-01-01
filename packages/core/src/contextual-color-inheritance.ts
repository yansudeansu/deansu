import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  classifyColorInheritanceValue,
  type ColorInheritanceValueKind,
} from './color-inheritance-value.js'
import {
  rankContextualPropertyDeclarations,
  type ContextualPropertyRanking,
} from './contextual-declaration-priority.js'
import type { ContextualInlineStyleSource } from './contextual-inline-styles.js'
import type { ContextualStylesheetAssociation } from './contextual-stylesheets.js'
import { isEstablishedMarkupDocumentRoot, type MarkupTarget } from './markup-context.js'
import { evaluateMarkupParent } from './markup-relationships.js'

export type ContextualColorInheritanceReason =
  | 'default-inheritance'
  | 'explicit-inheritance'
  | 'authored-declaration'
  | 'explicit-initial'
  | 'document-root-initial'
  | 'unresolved-ranking'
  | 'unresolved-value'
  | 'parent-unavailable'
  | 'parent-uncertain'

export interface ContextualColorTraceStep {
  readonly target: MarkupTarget
  readonly ranking: ContextualPropertyRanking
  readonly kind: ColorInheritanceValueKind
  readonly reason: ContextualColorInheritanceReason
}

/**
 * Traces supported author color inheritance within a markup context.
 *
 * Each step retains its contextual declaration ranking.
 * Runtime ancestry and computed values are not inferred.
 */
export function traceContextualColorInheritance(
  target: MarkupTarget,
  association: ContextualStylesheetAssociation,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
  inlineSource: ContextualInlineStyleSource,
): readonly ContextualColorTraceStep[] {
  const steps: ContextualColorTraceStep[] = []

  let current = target

  while (true) {
    const ranking = rankContextualPropertyDeclarations(
      current,
      association,
      'color',
      interpretations,
      inlineSource,
    )

    let kind: ColorInheritanceValueKind = 'unresolved'
    let reason: ContextualColorInheritanceReason = 'unresolved-ranking'

    if (ranking.status === 'established' || ranking.status === 'empty') {
      const value = ranking.leading?.declaration.value

      kind = classifyColorInheritanceValue(value, isEstablishedMarkupDocumentRoot(current))

      switch (kind) {
        case 'inherit':
          reason = value === undefined ? 'default-inheritance' : 'explicit-inheritance'
          break

        case 'declaration':
          reason = 'authored-declaration'
          break

        case 'initial':
          reason =
            value?.trim().toLowerCase() === 'initial' ? 'explicit-initial' : 'document-root-initial'
          break

        case 'unresolved':
          reason = 'unresolved-value'
          break
      }
    }

    const parent = current.path.at(-2)

    if (kind === 'inherit') {
      if (parent === undefined) {
        kind = 'unresolved'
        reason = 'parent-unavailable'
      } else if (evaluateMarkupParent(parent, current.element) !== 'established') {
        kind = 'unresolved'
        reason = 'parent-uncertain'
      }
    }

    steps.push(Object.freeze({ target: current, ranking, kind, reason }))

    if (kind !== 'inherit' || parent === undefined) {
      break
    }

    current = Object.freeze({
      context: current.context,
      element: parent,
      path: Object.freeze(current.path.slice(0, -1)),
    })
  }

  return Object.freeze(steps)
}
