import { describeDeclaration } from './contextual-declaration-english.js'
import type {
  ExplanationConflictCandidateParameters,
  ExplanationConflictParameters,
} from './contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type ConflictReason = Extract<ContextualExplanationReason, { family: 'conflict' }>['code']

function describeParticipant(participant: ExplanationConflictCandidateParameters): string {
  return `${describeDeclaration(participant.declaration)} from "${participant.selector.text}"`
}

function describeExclusion(
  participant: ExplanationConflictCandidateParameters,
): string | undefined {
  const declaration = describeParticipant(participant)

  switch (participant.applicability) {
    case 'no-match':
      return `${declaration} does not match the selected element`

    case 'outside-scope':
      return `${declaration} is outside the selected element's style scope`

    case 'inactive':
      return `${declaration} is inactive in this context`

    default:
      return undefined
  }
}

/**
 * Explains contextual declaration overlap without assigning
 * cascade priority or independently evaluating applicability.
 */
export function formatContextualConflictEnglish(
  reason: ConflictReason,
  parameters: ExplanationConflictParameters,
): string {
  const first = describeParticipant(parameters.first)
  const second = describeParticipant(parameters.second)
  const participants = `${first} and ${second}`
  const target = `<${parameters.tagName}>`
  const properties = parameters.overlappingProperties.map((property) => `"${property}"`).join(', ')

  switch (reason) {
    case 'established':
      return `${participants} both apply to the selected ${target} element and compete over ${properties}.`

    case 'excluded': {
      if (parameters.reason === 'disjoint-conditions') {
        return `${participants} cannot compete in this context because their conditions are mutually exclusive.`
      }

      const exclusions = [
        describeExclusion(parameters.first),
        describeExclusion(parameters.second),
      ].filter((description) => description !== undefined)

      const explanation = exclusions.length > 0 ? ` because ${exclusions.join(' and ')}` : ''

      return `The declarations cannot compete on the selected ${target} element${explanation}.`
    }

    case 'conditional':
      return `${participants} could compete over ${properties} on the selected ${target} element when their required conditions are satisfied.`

    case 'uncertain':
      if (parameters.reason === 'unassociated-occurrences') {
        return `Whether ${participants} compete cannot be established because their stylesheet occurrences are not reliably associated with the selected context.`
      }

      return `Whether ${participants} compete on the selected ${target} element cannot be established because their applicability is uncertain.`

    case 'unsupported':
      return `Whether ${participants} compete on the selected ${target} element cannot be established with the currently supported analysis.`
  }
}
