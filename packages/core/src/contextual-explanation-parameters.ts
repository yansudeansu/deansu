import type {
  SelectorBoundary,
  SelectorSpecificity,
  StyleCondition,
  StyleRule,
  StyleScope,
  StylesheetLimitation,
  StyleDeclaration,
  StyleSelector,
} from '@deansu/contracts'
import type { ColorInheritanceValueKind } from './color-inheritance-value.js'
import type { ContextualSelectorApplicability } from './contextual-applicability.js'
import type { ContextualStyleConflict } from './contextual-conflict.js'
import type {
  ContextualConditionalComparison,
  ContextualDeclarationCandidate,
  ContextualPropertyRanking,
} from './contextual-declaration-priority.js'
import type { ContextualPropertyRelationship } from './contextual-property-relationship.js'
import type { PropertyContribution } from './declaration-contribution.js'

/**
 * Authored selector information used in explanations.
 */
export interface ExplanationSelectorParameters {
  readonly text: string
  readonly specificity?: SelectorSpecificity
}

/**
 * Authored declaration information, not a computed property value.
 */
export type ExplanationDeclarationParameters = Pick<
  StyleDeclaration,
  'property' | 'normalizedProperty' | 'value' | 'important' | 'cssWideKeyword' | 'valueEvidence'
>

/**
 * Preserves the distinction between stylesheet and inline declarations.
 *
 * Authored occurrence indices do not establish runtime ordering.
 */
export type ExplanationCandidateParameters = {
  readonly declaration: ExplanationDeclarationParameters
  readonly propertyRelationship: ContextualPropertyRelationship
} & (
  | {
      readonly kind: 'stylesheet'
      readonly selector: ExplanationSelectorParameters
      readonly authoredIndex: number
      readonly ruleIndex: number
      readonly declarationIndex: number
    }
  | {
      readonly kind: 'inline'
      readonly declarationIndex: number
    }
)

export interface ExplanationApplicabilityParameters {
  readonly selector: ExplanationSelectorParameters
  readonly tagName: string
  readonly selectorMatch: ContextualSelectorApplicability['selectorMatch']
  readonly activation: ContextualSelectorApplicability['activation']
  readonly association: ContextualSelectorApplicability['association']
  readonly presence: ContextualSelectorApplicability['presence']
  readonly scopeCompatibility: ContextualSelectorApplicability['scope']['compatibility']
  readonly conditions: readonly Pick<StyleCondition, 'kind' | 'text' | 'mediaType'>[]
  readonly resourceLimitations: readonly StylesheetLimitation['kind'][]
  readonly scopeKinds: readonly StyleScope['kind'][]
  readonly boundaryKinds: readonly SelectorBoundary['kind'][]
  readonly importDiagnosticCodes: readonly string[]
  readonly selectorOrigin?: NonNullable<StyleRule['selectorOrigin']>
  readonly nestingDepth?: number
}

interface ExplanationRankingContextParameters {
  readonly property: string
  readonly orderEstablished: boolean
  readonly status: ContextualPropertyRanking['status']
}

/**
 * Describes a property ranking independently of whether it has
 * an unconditional leading declaration.
 */
export interface ExplanationRankingParameters extends ExplanationRankingContextParameters {
  readonly leading?: ExplanationCandidateParameters
  readonly conditionalCount: number
  readonly uncertainCount: number
  readonly unsupportedCount: number
  readonly excludedCount: number
  readonly unresolvedInlineStyleCount: number
}

/**
 * Describes an ordering restriction without treating authored
 * stylesheet order as established runtime cascade order.
 */
export interface ExplanationOrderingLimitationParameters extends ExplanationRankingContextParameters {
  readonly stylesheetOrderStatus: ContextualPropertyRanking['stylesheetOrder']['status']
}

/**
 * Identifies the category assigned to a candidate by contextual analysis.
 *
 * A leading declaration is not necessarily an established winner.
 */
export type ExplanationCandidateCategory =
  'leading' | 'lower-priority' | 'conditional' | 'uncertain' | 'unsupported' | 'excluded'

/**
 * Describes an individual declaration within a property ranking.
 */
export interface ExplanationCandidateContextParameters extends ExplanationRankingContextParameters {
  readonly candidate: ExplanationCandidateParameters
  readonly category: ExplanationCandidateCategory
}

/**
 * Describes a comparison between an unconditional leading
 * declaration and a lower-priority competitor.
 */
export interface ExplanationPriorityParameters extends ExplanationCandidateContextParameters {
  readonly competitor: ExplanationCandidateParameters
}

/**
 * Describes potential competition without establishing a runtime override.
 */
export interface ExplanationConditionalPriorityParameters extends ExplanationCandidateContextParameters {
  readonly competitor?: ExplanationCandidateParameters
  readonly couldOverride: ContextualConditionalComparison['couldOverride']
}

/**
 * Describes one participant in a contextual conflict without
 * assigning declaration priority.
 */
export interface ExplanationConflictCandidateParameters {
  readonly selector: ExplanationSelectorParameters
  readonly declaration: ExplanationDeclarationParameters
  readonly applicability: ContextualSelectorApplicability['outcome']
}

/**
 * Describes contextual overlap independently of cascade priority.
 */
export interface ExplanationConflictParameters {
  readonly tagName: string
  readonly first: ExplanationConflictCandidateParameters
  readonly second: ExplanationConflictCandidateParameters
  readonly overlappingProperties: ContextualStyleConflict['conflict']['overlappingProperties']
  readonly reason: ContextualStyleConflict['reason']
}

export type ExplanationPropertyContributionParameters = Pick<
  PropertyContribution,
  'property' | 'status' | 'limitation'
>

export interface ExplanationContributionParameters {
  readonly declaration: ExplanationDeclarationParameters
  readonly coverageComplete: boolean
  readonly properties: readonly ExplanationPropertyContributionParameters[]
}

export interface ExplanationInheritanceParameters {
  readonly property: 'color'
  readonly tagName: string
  readonly ancestorTagName?: string
  readonly declaration?: ExplanationDeclarationParameters
  readonly rankingStatus: ContextualPropertyRanking['status']
  readonly kind: ColorInheritanceValueKind
  readonly depth: number
}

/**
 * Preserves normalized selector information for explanations.
 */
export function createExplanationSelectorParameters(
  selector: StyleSelector,
): ExplanationSelectorParameters {
  return Object.freeze({
    text: selector.text,
    ...(selector.specificity === undefined ? {} : { specificity: selector.specificity }),
  })
}

/**
 * Preserves authored declaration information without resolving its value.
 */
export function createExplanationDeclarationParameters(
  declaration: StyleDeclaration,
): ExplanationDeclarationParameters {
  return Object.freeze({
    property: declaration.property,
    ...(declaration.normalizedProperty === undefined ||
    declaration.normalizedProperty === declaration.property
      ? {}
      : { normalizedProperty: declaration.normalizedProperty }),
    value: declaration.value,
    important: declaration.important,
    ...(declaration.cssWideKeyword === undefined
      ? {}
      : { cssWideKeyword: declaration.cssWideKeyword }),
    ...(declaration.valueEvidence === undefined
      ? {}
      : { valueEvidence: declaration.valueEvidence }),
  })
}

/**
 * Preserves the declaration origin and authored priority parameters.
 */
export function createExplanationCandidateParameters(
  candidate: ContextualDeclarationCandidate,
): ExplanationCandidateParameters {
  const parameters = {
    declaration: createExplanationDeclarationParameters(candidate.declaration),
    propertyRelationship: candidate.propertyRelationship,
    declarationIndex: candidate.declarationIndex,
  }

  if (candidate.kind === 'stylesheet') {
    return Object.freeze({
      ...parameters,
      kind: 'stylesheet',
      selector: createExplanationSelectorParameters(candidate.selector),
      authoredIndex: candidate.occurrence.authoredIndex,
      ruleIndex: candidate.ruleIndex,
    })
  }

  return Object.freeze({
    ...parameters,
    kind: 'inline',
  })
}
