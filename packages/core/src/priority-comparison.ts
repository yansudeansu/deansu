import type { SelectorSpecificity } from '@deansu/contracts'
import { compareSpecificities } from './specificity.js'

export type DeclarationPriorityReason =
  'importance' | 'inline-precedence' | 'specificity' | 'source-order'

interface DeclarationPriorityBase {
  readonly declaration: {
    readonly important: boolean
  }
}

export type ComparableDeclarationPriority = DeclarationPriorityBase &
  (
    | {
        readonly inline?: false
        readonly specificity: SelectorSpecificity
      }
    | {
        readonly inline: true
        readonly specificity?: never
      }
  )

/**
 * Compares supported author priority before source order.
 *
 * A positive result means the first candidate has higher priority.
 * A zero result requires separate source-order evidence.
 */
export function compareDeclarationPriority(
  first: ComparableDeclarationPriority,
  second: ComparableDeclarationPriority,
): number {
  const importance = Number(first.declaration.important) - Number(second.declaration.important)

  if (importance !== 0) {
    return importance
  }

  if (first.inline || second.inline) {
    return Number(first.inline === true) - Number(second.inline === true)
  }

  return compareSpecificities(first.specificity, second.specificity)
}

/**
 * Explains the decisive supported priority dimension.
 *
 * Source-order is returned when supported priority dimensions tie;
 * callers must establish the actual ordering independently.
 */
export function getDeclarationPriorityReason(
  first: ComparableDeclarationPriority,
  second: ComparableDeclarationPriority,
): DeclarationPriorityReason {
  if (first.declaration.important !== second.declaration.important) {
    return 'importance'
  }

  if (first.inline || second.inline) {
    return first.inline === second.inline ? 'source-order' : 'inline-precedence'
  }

  return compareSpecificities(first.specificity, second.specificity) === 0
    ? 'source-order'
    : 'specificity'
}
