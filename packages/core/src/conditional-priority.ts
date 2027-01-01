import type { SelectorSpecificity } from '@deansu/contracts'
import {
  compareDeclarationPriority,
  type ComparableDeclarationPriority,
  type DeclarationPriorityReason,
} from './priority-comparison.js'

type ConditionalDeclarationPriority = {
  readonly declaration: {
    readonly important: boolean
  }
} & (
  | {
      readonly inline?: false
      readonly specificity: SelectorSpecificity | undefined
    }
  | {
      readonly inline: true
      readonly specificity?: never
    }
)

export type ConditionalPriorityReason =
  DeclarationPriorityReason | 'unresolved-specificity' | 'unresolved-source-order'

export interface ConditionalPriorityComparison {
  readonly couldOverride: boolean
  readonly reason: ConditionalPriorityReason
}

function comparisonResult(
  couldOverride: boolean,
  reason: ConditionalPriorityReason,
): ConditionalPriorityComparison {
  return Object.freeze({ couldOverride, reason })
}

/**
 * Determines whether an otherwise supported conditional candidate
 * could outrank an unconditional declaration.
 *
 * Source order is positive when the conditional candidate occurs
 * later, negative when earlier, and undefined when not established.
 *
 * This comparison assumes equivalent cascade origins, layers
 * and encapsulation, with established inline precedence evidence.
 */
export function compareConditionalCandidatePriority(
  leading: ComparableDeclarationPriority,
  conditional: ConditionalDeclarationPriority,
  sourceOrder: number | undefined,
): ConditionalPriorityComparison {
  if (leading.declaration.important !== conditional.declaration.important) {
    return comparisonResult(conditional.declaration.important, 'importance')
  }

  if (leading.inline || conditional.inline) {
    if (Boolean(leading.inline) !== Boolean(conditional.inline)) {
      return comparisonResult(conditional.inline === true, 'inline-precedence')
    }

    return sourceOrder === undefined
      ? comparisonResult(true, 'unresolved-source-order')
      : comparisonResult(sourceOrder > 0, 'source-order')
  }

  if (conditional.specificity === undefined) {
    return comparisonResult(true, 'unresolved-specificity')
  }

  const comparison = compareDeclarationPriority(
    {
      declaration: conditional.declaration,
      specificity: conditional.specificity,
    },
    leading,
  )

  if (comparison !== 0) {
    return comparisonResult(comparison > 0, 'specificity')
  }

  return sourceOrder === undefined
    ? comparisonResult(true, 'unresolved-source-order')
    : comparisonResult(sourceOrder > 0, 'source-order')
}
