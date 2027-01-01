import type {
  ExplanationConditionalPriorityParameters,
  ExplanationPriorityParameters,
  ExplanationRankingParameters,
} from './contextual-explanation-parameters.js'
import { describeCandidate } from './contextual-declaration-english.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type PriorityReason = Extract<ContextualExplanationReason, { family: 'priority' }>['code']

type ConditionalPriorityReason = Extract<
  ContextualExplanationReason,
  { family: 'conditional-priority' }
>['code']

type RankingReason = Extract<ContextualExplanationReason, { family: 'ranking' }>['code']

function describePriorityReason(reason: PriorityReason, higherPriority: boolean): string {
  switch (reason) {
    case 'importance':
      return higherPriority
        ? 'it is marked !important'
        : 'the competing declaration is marked !important'

    case 'inline-precedence':
      return higherPriority
        ? 'it has inline style precedence'
        : 'the competing declaration has inline style precedence'

    case 'specificity':
      return higherPriority
        ? 'its selector has higher specificity'
        : 'the competing selector has higher specificity'

    case 'source-order':
      return higherPriority
        ? 'it occurs later in source order'
        : 'the competing declaration occurs later in source order'
  }
}

/**
 * Explains an existing priority comparison without establishing
 * an independent cascade winner.
 */
export function formatContextualPriorityEnglish(
  reason: PriorityReason,
  parameters: ExplanationPriorityParameters,
): string {
  let candidate = describeCandidate(parameters.candidate)
  let competitor = describeCandidate(parameters.competitor)

  if (
    candidate === competitor &&
    parameters.candidate.kind === 'stylesheet' &&
    parameters.competitor.kind === 'stylesheet'
  ) {
    if (parameters.candidate.authoredIndex !== parameters.competitor.authoredIndex) {
      candidate += ` (stylesheet occurrence ${parameters.candidate.authoredIndex + 1})`
      competitor += ` (stylesheet occurrence ${parameters.competitor.authoredIndex + 1})`
    } else if (parameters.candidate.ruleIndex !== parameters.competitor.ruleIndex) {
      candidate += ` (rule ${parameters.candidate.ruleIndex + 1})`
      competitor += ` (rule ${parameters.competitor.ruleIndex + 1})`
    } else if (parameters.candidate.declarationIndex !== parameters.competitor.declarationIndex) {
      candidate += ` (declaration ${parameters.candidate.declarationIndex + 1})`
      competitor += ` (declaration ${parameters.competitor.declarationIndex + 1})`
    }
  }

  if (reason === 'source-order' && !parameters.orderEstablished) {
    return `The authored order places ${candidate} ahead of ${competitor}, but runtime cascade order is not established.`
  }

  const comparison =
    parameters.status === 'established' ? 'takes precedence over' : 'provisionally ranks ahead of'

  return `For "${parameters.property}", ${candidate} ${comparison} ${competitor} because ${describePriorityReason(reason, true)}.`
}

/**
 * Explains whether a conditional declaration could affect
 * the existing leading declaration.
 */
export function formatContextualConditionalPriorityEnglish(
  reason: ConditionalPriorityReason,
  parameters: ExplanationConditionalPriorityParameters,
): string {
  const candidate = describeCandidate(parameters.candidate)

  switch (reason) {
    case 'no-leading-declaration':
      return `For "${parameters.property}", ${candidate} could apply when its conditions are satisfied, but no unconditional leading declaration is established.`

    case 'same-declaration':
      return `For "${parameters.property}", ${candidate} represents the same authored declaration as the leading candidate, not an independent override.`

    case 'unresolved-specificity':
      return `Whether ${candidate} could override the leading declaration for "${parameters.property}" cannot be established because selector specificity is unresolved.`

    case 'unresolved-source-order':
      return `Whether ${candidate} could override the leading declaration for "${parameters.property}" cannot be established because source order is unresolved.`

    case 'importance':
    case 'inline-precedence':
    case 'specificity':
    case 'source-order': {
      const competitor = parameters.competitor
        ? describeCandidate(parameters.competitor)
        : 'the leading declaration'

      const comparison = parameters.couldOverride ? 'could override' : 'cannot override'

      return `For "${parameters.property}", ${candidate} ${comparison} ${competitor} when its conditions are satisfied because ${describePriorityReason(reason, parameters.couldOverride)}.`
    }
  }
}

/**
 * Describes the established status of a property ranking.
 * A provisional leader is not presented as a computed value.
 */
export function formatContextualRankingEnglish(
  reason: RankingReason,
  parameters: ExplanationRankingParameters,
): string {
  const property = `"${parameters.property}"`
  const leading = parameters.leading ? describeCandidate(parameters.leading) : undefined

  switch (reason) {
    case 'established':
      return leading
        ? `The leading declaration for ${property} is ${leading}.`
        : `The declaration ranking for ${property} is established.`

    case 'conditional':
      return leading
        ? `The unconditional leading declaration for ${property} is ${leading}, but a conditional declaration could take precedence.`
        : `The applicable declaration for ${property} depends on conditions that are not established.`

    case 'uncertain': {
      const limitations: string[] = []

      if (!parameters.orderEstablished) {
        limitations.push('cascade ordering is unresolved')
      }

      if (parameters.uncertainCount > 0) {
        limitations.push('some declaration candidates remain uncertain')
      }

      if (parameters.unresolvedInlineStyleCount > 0) {
        limitations.push('some inline styles remain unresolved')
      }

      const explanation = limitations.length > 0 ? ` because ${limitations.join(' and ')}` : ''

      const result = `The final declaration ranking for ${property} cannot be established${explanation}.`

      return leading ? `${result} The provisional leading declaration is ${leading}.` : result
    }

    case 'unsupported': {
      const result = `The final declaration ranking for ${property} cannot be established with the currently supported analysis.`

      return leading ? `${result} The provisional leading declaration is ${leading}.` : result
    }

    case 'empty':
      return `No applicable authored declaration was established for ${property}.`
  }
}
