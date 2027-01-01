import type { ContextualDeclarationCandidate } from './contextual-declaration-priority.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import {
  createExplanationDeclarationEvidence,
  type ContextualExplanationEvidence,
} from './contextual-explanation-evidence.js'
import {
  createExplanationDeclarationParameters,
  type ExplanationContributionParameters,
} from './contextual-explanation-parameters.js'
import type { DeclarationContribution } from './declaration-contribution.js'

/**
 * Describes an existing declaration contribution without independently
 * determining affected properties or cascade outcomes.
 */
export function explainContextualContribution(
  candidate: ContextualDeclarationCandidate,
  contribution: DeclarationContribution,
): ContextualExplanation {
  if (candidate.key !== contribution.declarationKey) {
    throw new Error('Contribution does not belong to the supplied declaration')
  }

  const parameters: ExplanationContributionParameters = Object.freeze({
    declaration: createExplanationDeclarationParameters(candidate.declaration),
    coverageComplete: contribution.coverageComplete,
    properties: Object.freeze(
      contribution.properties.map(({ property, status, limitation }) =>
        Object.freeze({
          property,
          status,
          ...(limitation === undefined ? {} : { limitation }),
        }),
      ),
    ),
  })

  const rankings = new Set(contribution.rankings)

  const evidence: ContextualExplanationEvidence[] = [
    createExplanationDeclarationEvidence(candidate),
    ...[...rankings].map((ranking) =>
      Object.freeze({
        kind: 'property-ranking' as const,
        ranking,
      }),
    ),
  ]

  return Object.freeze({
    reason: Object.freeze({
      family: 'contribution',
      code: contribution.status,
    }),
    parameters,
    evidence: Object.freeze(evidence),
  })
}
