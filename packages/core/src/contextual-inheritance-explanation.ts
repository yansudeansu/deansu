import type { ContextualColorTraceStep } from './contextual-color-inheritance.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import {
  createExplanationDeclarationEvidence,
  createExplanationTargetEvidence,
  type ContextualExplanationEvidence,
} from './contextual-explanation-evidence.js'
import {
  createExplanationDeclarationParameters,
  type ExplanationInheritanceParameters,
} from './contextual-explanation-parameters.js'

/**
 * Describes existing contextual color inheritance decisions in trace order.
 *
 * Authored values are not computed and unresolved ancestry is not inferred.
 */
export function explainContextualInheritance(
  steps: readonly ContextualColorTraceStep[],
): readonly ContextualExplanation[] {
  return Object.freeze(
    steps.map((step, depth): ContextualExplanation => {
      const { target, ranking, kind, reason } = step
      const targetEvidence = createExplanationTargetEvidence(target)
      const parent = steps[depth + 1]
      const leading = ranking.leading

      const parameters: ExplanationInheritanceParameters = Object.freeze({
        property: 'color',
        tagName: target.element.tagName,
        ...(parent === undefined ? {} : { ancestorTagName: parent.target.element.tagName }),
        ...(leading === undefined
          ? {}
          : { declaration: createExplanationDeclarationParameters(leading.declaration) }),
        rankingStatus: ranking.status,
        kind,
        depth,
      })

      const evidence: ContextualExplanationEvidence[] = [
        targetEvidence,
        Object.freeze({
          kind: 'property-ranking' as const,
          ranking,
        }),
      ]

      if (leading) {
        evidence.push(createExplanationDeclarationEvidence(leading))
      }

      if (parent) {
        evidence.push(createExplanationTargetEvidence(parent.target))
      }

      return Object.freeze({
        reason: Object.freeze({
          family: 'inheritance',
          code: reason,
        }),
        parameters,
        evidence: Object.freeze(evidence),
      })
    }),
  )
}
