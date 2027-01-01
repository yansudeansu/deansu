import type { ContextualConflictCandidate, ContextualStyleConflict } from './contextual-conflict.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import { createExplanationTargetEvidence } from './contextual-explanation-evidence.js'
import {
  createExplanationDeclarationParameters,
  createExplanationSelectorParameters,
  type ExplanationConflictCandidateParameters,
  type ExplanationConflictParameters,
} from './contextual-explanation-parameters.js'

function createConflictCandidateParameters(
  participant: ContextualConflictCandidate,
): ExplanationConflictCandidateParameters {
  return Object.freeze({
    selector: createExplanationSelectorParameters(participant.candidate.selector),
    declaration: createExplanationDeclarationParameters(participant.candidate.declaration),
    applicability: participant.applicability.outcome,
  })
}

/**
 * Describes existing contextual conflict decisions without
 * independently establishing applicability or declaration priority.
 */
export function explainContextualConflict(
  conflict: ContextualStyleConflict,
): ContextualExplanation {
  const parameters: ExplanationConflictParameters = Object.freeze({
    tagName: conflict.target.element.tagName,
    first: createConflictCandidateParameters(conflict.first),
    second: createConflictCandidateParameters(conflict.second),
    overlappingProperties: Object.freeze([...conflict.conflict.overlappingProperties]),
    reason: conflict.reason,
  })

  return Object.freeze({
    reason: Object.freeze({
      family: 'conflict',
      code: conflict.outcome,
    }),
    parameters,
    evidence: Object.freeze([
      createExplanationTargetEvidence(conflict.target),
      Object.freeze({
        kind: 'conflict' as const,
        conflict,
      }),
    ]),
  })
}
