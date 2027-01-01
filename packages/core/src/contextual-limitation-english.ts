import { describeCandidate } from './contextual-declaration-english.js'
import type {
  ExplanationCandidateContextParameters,
  ExplanationOrderingLimitationParameters,
} from './contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type PriorityLimitationReason = Extract<
  ContextualExplanationReason,
  { family: 'limitation' }
>['code']

type OrderingLimitationReason = Extract<
  ContextualExplanationReason,
  { family: 'ordering-limitation' }
>['code']

const priorityLimitationDescriptions = {
  'missing-specificity': 'its selector specificity is unavailable',
  'selector-provenance': 'its selector is not established as directly authored',
  'rule-provenance': 'its style rule is not established as directly authored',
  'selector-origin': 'its selector origin is unresolved',
  'unknown-nesting': 'its nesting context is unavailable',
  'unknown-layers': 'its cascade layer context is unavailable',
  'cascade-layer': 'cascade layer precedence is not yet supported',
  'declaration-provenance': 'its declaration is not established as directly authored',
  'property-overlap': 'the property overlap cannot be fully resolved',
  'shorthand-value': 'its shorthand value has not been established against the property grammar',
  'grammar-mismatch': 'its value does not match the supported property grammar',
  'cascade-rollback': 'cascade rollback is not yet supported',
} satisfies Record<PriorityLimitationReason, string>

const orderingLimitationDescriptions = {
  'framework-unavailable': 'markup analysis is unavailable',
  'framework-incomplete': 'markup analysis is incomplete',
  'external-discovery-unavailable': 'external stylesheet discovery is unavailable',
  'occurrence-mismatch': 'authored stylesheet occurrences do not match the available analysis',
  'root-interpretation-unavailable': 'a stylesheet interpretation is unavailable',
  'root-interpretation-failed': 'a stylesheet interpretation failed',
  'stylesheet-interpretation-incomplete': 'a stylesheet interpretation is incomplete',
  'import-discovery-unavailable': 'stylesheet import discovery is unavailable',
  'import-resolution-restricted': 'stylesheet import resolution is restricted',
  'imported-interpretation-unavailable': 'an imported stylesheet interpretation is unavailable',
  'import-unsupported': 'a stylesheet import uses unsupported behavior',
  'imported-interpretation-failed': 'an imported stylesheet interpretation failed',
  'runtime-order-unavailable':
    'runtime stylesheet order is unavailable from the authored information',
  'multiple-inline-styles': 'the ordering of multiple inline styles is unresolved',
} satisfies Record<OrderingLimitationReason, string>

/**
 * Explains a recorded candidate limitation without independently
 * determining whether the candidate affects the final ranking.
 */
export function formatContextualLimitationEnglish(
  reason: PriorityLimitationReason,
  parameters: ExplanationCandidateContextParameters,
): string {
  const candidate = describeCandidate(parameters.candidate)
  const limitation = priorityLimitationDescriptions[reason]
  const property = `"${parameters.property}"`

  if (parameters.category === 'excluded') {
    return `For ${property}, ${candidate} is excluded from the current ranking. A separate analysis limitation remains: ${limitation}.`
  }

  return `The priority of ${candidate} for ${property} cannot be fully evaluated because ${limitation}.`
}

/**
 * Explains a recorded ordering restriction without treating
 * authored stylesheet order as established runtime order.
 */
export function formatContextualOrderingLimitationEnglish(
  reason: OrderingLimitationReason,
  parameters: ExplanationOrderingLimitationParameters,
): string {
  return `Cascade ordering for "${parameters.property}" cannot be fully established because ${orderingLimitationDescriptions[reason]}.`
}
