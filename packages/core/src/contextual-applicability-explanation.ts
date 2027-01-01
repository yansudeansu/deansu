import type { ContextualSelectorApplicability } from './contextual-applicability.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import {
  createExplanationApplicabilityEvidence,
  createExplanationTargetEvidence,
  type ContextualExplanationEvidence,
} from './contextual-explanation-evidence.js'
import {
  createExplanationSelectorParameters,
  type ExplanationApplicabilityParameters,
} from './contextual-explanation-parameters.js'
import type { ContextualStylesheetOccurrence } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'

/**
 * Describes an existing applicability outcome without repeating
 * selector matching or establishing declaration priority.
 */
export function explainContextualApplicability(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
  applicability: ContextualSelectorApplicability,
): ContextualExplanation {
  const { selector, scope, selectorContext } = applicability

  const parameters: ExplanationApplicabilityParameters = Object.freeze({
    selector: createExplanationSelectorParameters(selector),
    tagName: target.element.tagName,
    selectorMatch: applicability.selectorMatch,
    activation: applicability.activation,
    association: applicability.association,
    presence: applicability.presence,
    scopeCompatibility: scope.compatibility,
    resourceLimitations: Object.freeze(
      (scope.applicability?.limitations ?? []).map(({ kind }) => kind),
    ),
    scopeKinds: Object.freeze(scope.scopes.map(({ kind }) => kind)),
    boundaryKinds: Object.freeze(scope.boundaries.map(({ kind }) => kind)),
    importDiagnosticCodes: Object.freeze(applicability.importDiagnostics.map(({ code }) => code)),
    ...(selectorContext.selectorOrigin === undefined
      ? {}
      : { selectorOrigin: selectorContext.selectorOrigin }),
    ...(selectorContext.nesting === undefined
      ? {}
      : { nestingDepth: selectorContext.nesting.length }),
    conditions: Object.freeze(
      applicability.conditions.map(({ kind, text, mediaType }) =>
        Object.freeze({
          kind,
          text,
          ...(mediaType === undefined ? {} : { mediaType }),
        }),
      ),
    ),
  })

  const evidence: ContextualExplanationEvidence[] = [
    createExplanationTargetEvidence(target),
    Object.freeze({
      kind: 'selector',
      occurrenceKey: occurrence.key,
      location: selector.location,
      provenance: selector.provenance,
    }),
    createExplanationApplicabilityEvidence(occurrence, applicability),
  ]

  for (const condition of applicability.conditions) {
    evidence.push(
      Object.freeze({
        kind: 'condition',
        location: condition.location,
      }),
    )
  }

  return Object.freeze({
    reason: Object.freeze({
      family: 'applicability',
      code: applicability.outcome,
    }),
    parameters,
    evidence: Object.freeze(evidence),
  })
}
