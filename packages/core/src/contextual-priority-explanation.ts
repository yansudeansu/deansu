import type {
  ContextualDeclarationCandidate,
  ContextualPropertyRanking,
} from './contextual-declaration-priority.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import {
  createExplanationApplicabilityEvidence,
  createExplanationDeclarationEvidence,
  createExplanationInlineStyleEvidence,
  createExplanationTargetEvidence,
  type ContextualExplanationEvidence,
  type ExplanationContextualOrderEvidence,
  type ExplanationStylesheetOrderEvidence,
} from './contextual-explanation-evidence.js'
import {
  createExplanationCandidateParameters,
  type ExplanationCandidateCategory,
  type ExplanationOrderingLimitationParameters,
  type ExplanationRankingParameters,
} from './contextual-explanation-parameters.js'
import type { MarkupTarget } from './markup-context.js'

/**
 * Describes existing contextual priority decisions without
 * independently establishing applicability or cascade outcomes.
 */
export function explainContextualPriority(
  target: MarkupTarget,
  ranking: ContextualPropertyRanking,
): readonly ContextualExplanation[] {
  const targetEvidence = createExplanationTargetEvidence(target)

  if (
    targetEvidence.contextKey !== ranking.contextKey ||
    targetEvidence.targetKey !== ranking.targetKey
  ) {
    throw new Error('Contextual ranking does not belong to the supplied markup target')
  }

  const context = {
    property: ranking.property,
    orderEstablished: ranking.orderEstablished,
    status: ranking.status,
  }

  const leading = ranking.leading
  const leadingParameters = leading ? createExplanationCandidateParameters(leading) : undefined

  const explanations: ContextualExplanation[] = []

  function candidateEvidence(
    ...candidates: ContextualDeclarationCandidate[]
  ): readonly ContextualExplanationEvidence[] {
    return Object.freeze([targetEvidence, ...candidates.map(createExplanationDeclarationEvidence)])
  }

  const rankingParameters: ExplanationRankingParameters = Object.freeze({
    ...context,
    ...(leadingParameters === undefined ? {} : { leading: leadingParameters }),
    conditionalCount: ranking.conditional.length,
    uncertainCount: ranking.uncertain.length,
    unsupportedCount: ranking.unsupported.length,
    excludedCount: ranking.excluded.length,
    unresolvedInlineStyleCount: ranking.unresolvedInlineStyles.length,
  })

  const orderingEvidence: readonly (
    ExplanationStylesheetOrderEvidence | ExplanationContextualOrderEvidence
  )[] = Object.freeze([
    ...ranking.stylesheetOrder.limitations.map((limitation) =>
      Object.freeze({
        kind: 'stylesheet-order' as const,
        limitation,
      }),
    ),
    ...ranking.orderLimitations.map((limitation) =>
      Object.freeze({
        kind: 'contextual-order' as const,
        limitation,
      }),
    ),
  ])

  const rankingEvidence: ContextualExplanationEvidence[] = [
    targetEvidence,
    ...(leading ? [createExplanationDeclarationEvidence(leading)] : []),
    ...ranking.conditionalComparisons
      .filter(({ couldOverride }) => couldOverride)
      .map(({ candidate }) => createExplanationDeclarationEvidence(candidate)),
    ...ranking.uncertain.map(createExplanationDeclarationEvidence),
    ...ranking.unsupported.map(createExplanationDeclarationEvidence),
    ...ranking.excluded.map(createExplanationDeclarationEvidence),
    ...ranking.unresolvedInlineStyles.map(createExplanationInlineStyleEvidence),
    ...orderingEvidence,
  ]

  explanations.push(
    Object.freeze({
      reason: Object.freeze({
        family: 'ranking',
        code: ranking.status,
      }),
      parameters: rankingParameters,
      evidence: Object.freeze(rankingEvidence),
    }),
  )

  const orderingParameters: ExplanationOrderingLimitationParameters = Object.freeze({
    ...context,
    stylesheetOrderStatus: ranking.stylesheetOrder.status,
  })

  for (const evidence of orderingEvidence) {
    explanations.push(
      Object.freeze({
        reason: Object.freeze({
          family: 'ordering-limitation',
          code: evidence.limitation.reason,
        }),
        parameters: orderingParameters,
        evidence: Object.freeze([targetEvidence, evidence]),
      }),
    )
  }

  if (leading && leadingParameters) {
    for (const { candidate, reason } of ranking.lowerPriority) {
      explanations.push(
        Object.freeze({
          reason: Object.freeze({
            family: 'priority',
            code: reason,
          }),
          parameters: Object.freeze({
            ...context,
            candidate: leadingParameters,
            category: 'leading',
            competitor: createExplanationCandidateParameters(candidate),
          }),
          evidence: candidateEvidence(leading, candidate),
        }),
      )
    }
  }

  for (const { candidate, couldOverride, reason } of ranking.conditionalComparisons) {
    explanations.push(
      Object.freeze({
        reason: Object.freeze({
          family: 'conditional-priority',
          code: reason,
        }),
        parameters: Object.freeze({
          ...context,
          candidate: createExplanationCandidateParameters(candidate),
          category: 'conditional',
          ...(leadingParameters === undefined ? {} : { competitor: leadingParameters }),
          couldOverride,
        }),
        evidence: Object.freeze([
          ...candidateEvidence(candidate, ...(leading ? [leading] : [])),
          createExplanationApplicabilityEvidence(candidate.occurrence, candidate.applicability),
        ]),
      }),
    )
  }

  const candidateGroups: readonly {
    readonly category: ExplanationCandidateCategory
    readonly candidates: readonly ContextualDeclarationCandidate[]
  }[] = [
    {
      category: 'leading',
      candidates: leading ? [leading] : [],
    },
    {
      category: 'lower-priority',
      candidates: ranking.lowerPriority.map(({ candidate }) => candidate),
    },
    {
      category: 'conditional',
      candidates: ranking.conditional,
    },
    {
      category: 'uncertain',
      candidates: ranking.uncertain,
    },
    {
      category: 'unsupported',
      candidates: ranking.unsupported,
    },
    {
      category: 'excluded',
      candidates: ranking.excluded,
    },
  ]

  for (const { category, candidates } of candidateGroups) {
    for (const candidate of candidates) {
      const parameters = Object.freeze({
        ...context,
        candidate: createExplanationCandidateParameters(candidate),
        category,
      })
      const evidence = candidateEvidence(candidate)

      explanations.push(
        Object.freeze({
          reason: Object.freeze({
            family: 'property-relationship',
            code: candidate.propertyRelationship,
          }),
          parameters,
          evidence,
        }),
      )

      for (const limitation of candidate.priorityLimitations) {
        explanations.push(
          Object.freeze({
            reason: Object.freeze({
              family: 'limitation',
              code: limitation,
            }),
            parameters,
            evidence,
          }),
        )
      }
    }
  }

  return Object.freeze(explanations)
}
