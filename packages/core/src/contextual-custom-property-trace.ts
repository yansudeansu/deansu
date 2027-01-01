import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  rankContextualPropertyDeclarations,
  type ContextualPropertyRanking,
} from './contextual-declaration-priority.js'
import type { ContextualInlineStyleSource } from './contextual-inline-styles.js'
import type { ContextualStylesheetAssociation } from './contextual-stylesheets.js'
import { isEstablishedMarkupDocumentRoot, type MarkupTarget } from './markup-context.js'
import { evaluateMarkupParent } from './markup-relationships.js'

export type ContextualCustomPropertyTraceReason =
  | 'authored-definition'
  | 'potential-default-inheritance'
  | 'explicit-inheritance'
  | 'potential-unset-inheritance'
  | 'default-inheritance'
  | 'unset-inheritance'
  | 'registration-initial'
  | 'explicit-initial'
  | 'document-root-initial'
  | 'unresolved-ranking'
  | 'parent-unavailable'
  | 'parent-uncertain'

export interface ContextualCustomPropertyTraceOptions {
  /**
   * Independently established default inheritance semantics.
   * Undefined preserves registration-dependent tracing.
   */
  readonly inherits?: boolean
}

export interface ContextualCustomPropertyTraceStep {
  readonly target: MarkupTarget
  readonly ranking: ContextualPropertyRanking
  readonly reason: ContextualCustomPropertyTraceReason

  /**
   * Evidence for reaching this element from the requested target.
   * Default inheritance remains registration-dependent until registration
   * semantics are established.
   */
  readonly pathEvidence: 'established' | 'registration-dependent'
}

function requiresParent(reason: ContextualCustomPropertyTraceReason): boolean {
  return (
    reason === 'potential-default-inheritance' ||
    reason === 'explicit-inheritance' ||
    reason === 'potential-unset-inheritance' ||
    reason === 'default-inheritance' ||
    reason === 'unset-inheritance'
  )
}

function classifyRanking(
  ranking: ContextualPropertyRanking,
  inherits: boolean | undefined,
): ContextualCustomPropertyTraceReason {
  if (ranking.status !== 'established' && ranking.status !== 'empty') {
    return 'unresolved-ranking'
  }

  const declaration = ranking.leading?.declaration

  if (declaration === undefined) {
    if (inherits === false) {
      return 'registration-initial'
    }

    return inherits === true ? 'default-inheritance' : 'potential-default-inheritance'
  }

  const keyword = declaration.cssWideKeyword ?? declaration.value.trim().toLowerCase()

  switch (keyword) {
    case 'inherit':
      return 'explicit-inheritance'
    case 'unset':
      if (inherits === false) {
        return 'registration-initial'
      }

      return inherits === true ? 'unset-inheritance' : 'potential-unset-inheritance'
    case 'initial':
      return 'explicit-initial'
    case 'revert':
    case 'revert-layer':
      return 'unresolved-ranking'
    default:
      return 'authored-definition'
  }
}

/**
 * Traces contextual authored custom property definitions.
 *
 * Uses supplied inheritance semantics without inferring registration
 * applicability, runtime ancestry or computed values.
 */
export function traceContextualCustomPropertyDefinitions(
  target: MarkupTarget,
  association: ContextualStylesheetAssociation,
  property: string,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
  inlineSource: ContextualInlineStyleSource,
  options: ContextualCustomPropertyTraceOptions = {},
): readonly ContextualCustomPropertyTraceStep[] {
  if (!property.startsWith('--') || property.length <= 2) {
    throw new Error('Expected a custom property name')
  }

  const steps: ContextualCustomPropertyTraceStep[] = []
  let current = target
  let pathEvidence: ContextualCustomPropertyTraceStep['pathEvidence'] = 'established'

  while (true) {
    const ranking = rankContextualPropertyDeclarations(
      current,
      association,
      property,
      interpretations,
      inlineSource,
    )

    let reason = classifyRanking(ranking, options.inherits)
    const parent = current.path.at(-2)

    if (requiresParent(reason)) {
      if (isEstablishedMarkupDocumentRoot(current)) {
        reason = 'document-root-initial'
      } else if (parent === undefined) {
        reason = 'parent-unavailable'
      } else if (evaluateMarkupParent(parent, current.element) !== 'established') {
        reason = 'parent-uncertain'
      }
    }

    steps.push(Object.freeze({ target: current, ranking, reason, pathEvidence }))

    if (!requiresParent(reason) || parent === undefined) {
      break
    }

    if (reason === 'potential-default-inheritance' || reason === 'potential-unset-inheritance') {
      pathEvidence = 'registration-dependent'
    }

    current = Object.freeze({
      context: current.context,
      element: parent,
      path: Object.freeze(current.path.slice(0, -1)),
    })
  }

  return Object.freeze(steps)
}
