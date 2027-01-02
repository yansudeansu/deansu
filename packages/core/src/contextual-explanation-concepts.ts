import type { SelectorBoundary } from '@deansu/contracts'
import type { ContextualSelectorApplicability } from './contextual-applicability.js'
import {
  getContextualEducationalReferences,
  type ContextualEducationalConcept,
  type ContextualEducationalReference,
  type ContextualEducationalReferenceId,
} from './contextual-educational-references.js'
import {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from './contextual-explanation.js'
import type {
  ExplanationApplicabilityParameters,
  ExplanationCandidateContextParameters,
} from './contextual-explanation-parameters.js'
import { hasContextualLogicalProperty } from './contextual-property-relationship.js'
import { contextualExplanationReasonConcepts } from './contextual-explanation-reason-concepts.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'
import type { ExplanationMarkupEvidence } from './contextual-explanation-evidence.js'
import {
  addInlineStyleConcepts,
  addMarkupSelectorConcepts,
  addOwnedStylesheetConcepts,
  getConditionalRenderingConcept,
  getTargetMarkupEvidence,
} from './contextual-explanation-framework-concepts.js'
import { getSourceLocationKey } from './style-identity.js'

const conditionConcepts = {
  media: ['css.media-queries'],
  supports: ['css.feature-queries'],
  container: ['css.container-queries'],
  other: [],
} as const satisfies Readonly<
  Record<
    ExplanationApplicabilityParameters['conditions'][number]['kind'],
    readonly ContextualEducationalConcept[]
  >
>

function addConditionConcepts(
  concepts: Set<ContextualEducationalConcept>,
  conditions: ExplanationApplicabilityParameters['conditions'],
): void {
  for (const condition of conditions) {
    for (const concept of conditionConcepts[condition.kind]) {
      concepts.add(concept)
    }
  }
}

function getBoundaryConcept(boundary: SelectorBoundary): ContextualEducationalConcept | undefined {
  switch (boundary.framework) {
    case 'vue':
      switch (boundary.kind) {
        case 'deep':
          return 'vue.deep-selectors'

        case 'global':
          return 'vue.global-selectors'

        case 'slotted':
          return 'vue.slotted-selectors'

        default:
          return undefined
      }

    case 'angular':
      switch (boundary.kind) {
        case 'host':
        case 'host-context':
          return 'angular.host-selectors'

        case 'deep':
          return 'angular.deep-selectors'

        default:
          return undefined
      }

    case 'svelte':
      return boundary.kind === 'global' ? 'svelte.global-selectors' : undefined

    default:
      return undefined
  }
}

/**
 * Associates explicitly recorded selector syntax.
 *
 * Framework boundaries are handled independently of native pseudo-selectors.
 * Native pseudo-selectors remain distinct from framework boundary syntax
 * through their original source identities.
 */
function addSelectorEvidenceConcepts(
  concepts: Set<ContextualEducationalConcept>,
  applicability: ContextualSelectorApplicability,
): void {
  concepts.add('css.selectors')

  if ((applicability.selector.attributes?.length ?? 0) > 0) {
    concepts.add('css.attribute-selectors')
  }

  const pseudos = applicability.selector.pseudos ?? []

  const pseudoLocations = new Set(pseudos.map(({ location }) => getSourceLocationKey(location)))

  const boundaryLocations = new Set(
    applicability.scope.boundaries.map(({ location }) => getSourceLocationKey(location)),
  )

  // Avoid classifying ambiguous framework boundary syntax as native CSS.
  if ([...boundaryLocations].some((key) => !pseudoLocations.has(key))) {
    return
  }

  for (const pseudo of pseudos) {
    if (boundaryLocations.has(getSourceLocationKey(pseudo.location))) {
      continue
    }

    if (pseudo.kind === 'pseudo-class') {
      concepts.add('css.pseudo-classes')
    } else {
      concepts.add('css.pseudo-elements')
    }
  }
}

function addConditionalApplicabilityConcepts(
  concepts: Set<ContextualEducationalConcept>,
  applicability: ContextualSelectorApplicability,
  markup: ExplanationMarkupEvidence | undefined,
): void {
  if (applicability.outcome !== 'conditional') {
    return
  }

  addConditionConcepts(concepts, applicability.conditions)

  if (applicability.selectorMatch === 'conditional') {
    addSelectorEvidenceConcepts(concepts, applicability)
    addMarkupSelectorConcepts(concepts, markup, applicability.selector)
  }
}

function addPropertyRelationshipConcepts(
  concepts: Set<ContextualEducationalConcept>,
  parameters: ExplanationCandidateContextParameters,
): void {
  const declaration = parameters.candidate.declaration
  const property = declaration.normalizedProperty ?? declaration.property

  if (property === 'all') {
    concepts.add('css.shorthand')

    if (declaration.cssWideKeyword !== undefined) {
      concepts.add('css.wide-keywords')
    }

    return
  }

  if (hasContextualLogicalProperty(property) || hasContextualLogicalProperty(parameters.property)) {
    concepts.add('css.logical-properties')
  }
}

function getReasonConcepts(
  reason: ContextualExplanationReason,
): readonly ContextualEducationalConcept[] {
  switch (reason.family) {
    case 'applicability':
      return contextualExplanationReasonConcepts.applicability[reason.code]

    case 'priority':
      return contextualExplanationReasonConcepts.priority[reason.code]

    case 'conditional-priority':
      return contextualExplanationReasonConcepts['conditional-priority'][reason.code]

    case 'ranking':
      return contextualExplanationReasonConcepts.ranking[reason.code]

    case 'limitation':
      return contextualExplanationReasonConcepts.limitation[reason.code]

    case 'ordering-limitation':
      return contextualExplanationReasonConcepts['ordering-limitation'][reason.code]

    case 'property-relationship':
      return contextualExplanationReasonConcepts['property-relationship'][reason.code]

    case 'conflict':
      return contextualExplanationReasonConcepts.conflict[reason.code]

    case 'contribution':
      return contextualExplanationReasonConcepts.contribution[reason.code]

    case 'inheritance':
      return contextualExplanationReasonConcepts.inheritance[reason.code]
  }

  const exhaustive: never = reason
  throw new Error(`Unsupported explanation reason: ${String(exhaustive)}`)
}

/**
 * Associates educational concepts with recorded explanation reasons,
 * structured parameters and supporting evidence.
 *
 * The association does not establish applicability, resolve declaration
 * values or compare cascade priority.
 */
export function getContextualExplanationConcepts(
  explanation: ContextualExplanation,
): readonly ContextualEducationalConcept[] {
  const concepts = new Set<ContextualEducationalConcept>(getReasonConcepts(explanation.reason))

  if (isContextualExplanationFamily(explanation, 'applicability')) {
    const { reason, parameters } = explanation
    const markup = getTargetMarkupEvidence(explanation)

    if (parameters.selectorMatch === reason.code) {
      concepts.add('css.selectors')
    }

    for (const evidence of explanation.evidence) {
      if (evidence.kind !== 'applicability') {
        continue
      }

      if (parameters.selectorMatch === reason.code) {
        addSelectorEvidenceConcepts(concepts, evidence.applicability)
        addMarkupSelectorConcepts(concepts, markup, evidence.applicability.selector)
      }

      addOwnedStylesheetConcepts(concepts, evidence, markup)

      if (evidence.occurrence.occurrence.kind === 'imported') {
        concepts.add('css.stylesheet-import')
      }

      for (const boundary of evidence.applicability.scope.boundaries) {
        const concept = getBoundaryConcept(boundary)

        if (concept !== undefined) {
          concepts.add(concept)
        }
      }
    }

    if (reason.code === 'conditional') {
      addConditionConcepts(concepts, parameters.conditions)

      if (parameters.presence === 'conditional') {
        const concept = getConditionalRenderingConcept(markup?.frameworkId ?? markup?.adapterId)

        if (concept !== undefined) {
          concepts.add(concept)
        }
      }
    }

    if ((parameters.nestingDepth ?? 0) > 0) {
      concepts.add('css.nesting')
    }

    if (parameters.scopeKinds.includes('css-scope')) {
      concepts.add('css.scoping')
    }

    if (parameters.scopeKinds.includes('shadow-root')) {
      concepts.add('web.shadow-dom')
    }

    if (parameters.importDiagnosticCodes.length > 0) {
      concepts.add('css.stylesheet-import')
    }
  }

  if (isContextualExplanationFamily(explanation, 'conditional-priority')) {
    for (const evidence of explanation.evidence) {
      if (evidence.kind === 'applicability') {
        addConditionalApplicabilityConcepts(
          concepts,
          evidence.applicability,
          getTargetMarkupEvidence(explanation),
        )
      }
    }
  }

  if (
    isContextualExplanationFamily(explanation, 'conflict') &&
    explanation.reason.code === 'conditional'
  ) {
    for (const evidence of explanation.evidence) {
      if (evidence.kind === 'conflict') {
        addConditionalApplicabilityConcepts(
          concepts,
          evidence.conflict.first.applicability,
          getTargetMarkupEvidence(explanation),
        )

        addConditionalApplicabilityConcepts(
          concepts,
          evidence.conflict.second.applicability,
          getTargetMarkupEvidence(explanation),
        )
      }
    }
  }

  if (
    (isContextualExplanationFamily(explanation, 'priority') &&
      explanation.reason.code === 'inline-precedence') ||
    (isContextualExplanationFamily(explanation, 'conditional-priority') &&
      explanation.reason.code === 'inline-precedence') ||
    (isContextualExplanationFamily(explanation, 'ordering-limitation') &&
      explanation.reason.code === 'multiple-inline-styles') ||
    (isContextualExplanationFamily(explanation, 'ranking') &&
      explanation.parameters.unresolvedInlineStyleCount > 0)
  ) {
    addInlineStyleConcepts(concepts, explanation)
  }

  if (
    isContextualExplanationFamily(explanation, 'property-relationship') &&
    explanation.reason.code !== 'direct'
  ) {
    addPropertyRelationshipConcepts(concepts, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'contribution')) {
    if (explanation.parameters.properties.length > 1) {
      concepts.add('css.shorthand')
    }
  }

  if (isContextualExplanationFamily(explanation, 'inheritance')) {
    const declaration = explanation.parameters.declaration

    if (declaration?.cssWideKeyword !== undefined) {
      concepts.add('css.wide-keywords')
    }

    if (declaration?.value.trim().toLowerCase() === 'currentcolor') {
      concepts.add('css.current-color')
    }
  }

  if (isContextualExplanationFamily(explanation, 'limitation')) {
    if (explanation.reason.code === 'property-overlap') {
      addPropertyRelationshipConcepts(concepts, explanation.parameters)
    }

    if (
      explanation.reason.code === 'cascade-rollback' &&
      explanation.parameters.candidate.declaration.cssWideKeyword === 'revert-layer'
    ) {
      concepts.add('css.layers')
    }
  }

  return Object.freeze([...concepts])
}

/**
 * Resolves educational concepts through the shared reference catalog.
 *
 * References retain their catalog identities and first association order.
 * Multiple concepts resolving to the same reference produce one entry.
 */
export function getContextualExplanationEducationalReferences(
  explanation: ContextualExplanation,
): readonly ContextualEducationalReference[] {
  const references = new Map<ContextualEducationalReferenceId, ContextualEducationalReference>()

  for (const concept of getContextualExplanationConcepts(explanation)) {
    for (const reference of getContextualEducationalReferences(concept)) {
      if (!references.has(reference.id)) {
        references.set(reference.id, reference)
      }
    }
  }

  return Object.freeze([...references.values()])
}
