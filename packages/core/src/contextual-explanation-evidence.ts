import type {
  InlineStyleFinding,
  MarkupElement,
  SourceLocation,
  StyleProvenance,
} from '@deansu/contracts'
import type { ContextualSelectorApplicability } from './contextual-applicability.js'
import type { ContextualStyleConflict } from './contextual-conflict.js'
import type { ContextualStylesheetOccurrence } from './contextual-stylesheets.js'
import type {
  ContextualDeclarationCandidate,
  ContextualOrderLimitation,
  ContextualPropertyRanking,
} from './contextual-declaration-priority.js'
import type { ContextualInlineStyleAssociation } from './contextual-inline-styles.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupContextKey, getMarkupTargetKey } from './markup-context-identity.js'
import type { StylesheetOrderLimitation } from './stylesheet-order.js'

/**
 * Preserves markup evidence relevant to explanation associations
 * without duplicating the complete markup tree.
 */
export interface ExplanationMarkupEvidence extends Pick<
  MarkupElement,
  'attributes' | 'dynamicAttributes' | 'classEvidence' | 'structuralEvidence'
> {
  readonly ownerUri: string
  readonly adapterId: string | null
  readonly frameworkId?: string
  readonly contextKind: MarkupTarget['context']['kind']
}

/**
 * Identifies a markup target within an analysis snapshot.
 *
 * Implicit elements retain their contextual identity without
 * requiring an invented authored source location.
 */
export interface ExplanationTargetEvidence {
  readonly kind: 'target'
  readonly contextKey: string
  readonly targetKey: string
  readonly location?: SourceLocation
  readonly markup?: ExplanationMarkupEvidence
}

/**
 * Preserves declaration identity and original source evidence.
 *
 * Source keys identify authored declarations while declaration
 * keys distinguish contextual occurrences.
 */
export type ExplanationDeclarationEvidence = {
  readonly kind: 'declaration'
  readonly declarationKey: string
  readonly sourceKey: string
  readonly location: SourceLocation
  readonly propertyLocation?: SourceLocation
  readonly valueLocation?: SourceLocation
  readonly provenance: StyleProvenance
} & (
  | {
      readonly origin: 'stylesheet'
      readonly occurrenceKey: string
      readonly selectorLocation: SourceLocation
      readonly selectorProvenance: StyleProvenance
    }
  | {
      readonly origin: 'inline'
      readonly inlineStyleKey: string
      readonly finding?: InlineStyleFinding
    }
)

/**
 * Preserves selector evidence independently of declarations.
 */
export interface ExplanationSelectorEvidence {
  readonly kind: 'selector'
  readonly occurrenceKey: string
  readonly location: SourceLocation
  readonly provenance: StyleProvenance
}

export interface ExplanationConditionEvidence {
  readonly kind: 'condition'
  readonly location: SourceLocation
}

/**
 * Preserves the original resource and applicability analysis,
 * including ownership, scope, activation and selector context.
 */
export interface ExplanationApplicabilityEvidence {
  readonly kind: 'applicability'
  readonly occurrence: ContextualStylesheetOccurrence
  readonly applicability: ContextualSelectorApplicability
}

/**
 * Retains both conflict participants and their original contextual analysis.
 */
export interface ExplanationConflictEvidence {
  readonly kind: 'conflict'
  readonly conflict: ContextualStyleConflict
}

export interface ExplanationInlineStyleEvidence {
  readonly kind: 'inline-style'
  readonly inlineStyleKey: string
  readonly location: SourceLocation
  readonly finding?: InlineStyleFinding
}

/**
 * Retains authored stylesheet ordering limitations and their original
 * resource, interpretation and import-chain evidence.
 */
export interface ExplanationStylesheetOrderEvidence {
  readonly kind: 'stylesheet-order'
  readonly limitation: StylesheetOrderLimitation
}

/**
 * Retains contextual restrictions independently of authored
 * stylesheet ordering completeness.
 */
export interface ExplanationContextualOrderEvidence {
  readonly kind: 'contextual-order'
  readonly limitation: ContextualOrderLimitation
}

/**
 * Retains the original property ranking supporting a declaration
 * contribution without independently establishing its outcome.
 */
export interface ExplanationPropertyRankingEvidence {
  readonly kind: 'property-ranking'
  readonly ranking: ContextualPropertyRanking
}

/**
 * Supporting evidence references existing analysis identities and
 * source locations without independently establishing cascade outcomes.
 */
export type ContextualExplanationEvidence =
  | ExplanationTargetEvidence
  | ExplanationSelectorEvidence
  | ExplanationDeclarationEvidence
  | ExplanationConditionEvidence
  | ExplanationApplicabilityEvidence
  | ExplanationConflictEvidence
  | ExplanationInlineStyleEvidence
  | ExplanationStylesheetOrderEvidence
  | ExplanationContextualOrderEvidence
  | ExplanationPropertyRankingEvidence

/**
 * Preserves contextual target identity and available authored location.
 */
export function createExplanationTargetEvidence(target: MarkupTarget): ExplanationTargetEvidence {
  const frameworkId =
    target.element.frameworkId ??
    (target.context.kind === 'external-template'
      ? target.context.analysis.reference.frameworkId
      : undefined)

  return Object.freeze({
    kind: 'target',
    contextKey: getMarkupContextKey(target.context),
    targetKey: getMarkupTargetKey(target),
    markup: Object.freeze({
      ownerUri: target.context.ownerUri,
      adapterId: target.context.analysis.adapterId,
      ...(frameworkId === undefined ? {} : { frameworkId }),
      contextKind: target.context.kind,
      attributes: target.element.attributes,
      ...(target.element.dynamicAttributes === undefined
        ? {}
        : { dynamicAttributes: target.element.dynamicAttributes }),
      ...(target.element.classEvidence === undefined
        ? {}
        : { classEvidence: target.element.classEvidence }),
      ...(target.element.structuralEvidence === undefined
        ? {}
        : { structuralEvidence: target.element.structuralEvidence }),
    }),
    ...(target.element.origin === 'authored' ? { location: target.element.location } : {}),
  })
}

/**
 * Retains original contextual applicability and stylesheet occurrence evidence.
 */
export function createExplanationApplicabilityEvidence(
  occurrence: ContextualStylesheetOccurrence,
  applicability: ContextualSelectorApplicability,
): ExplanationApplicabilityEvidence {
  return Object.freeze({
    kind: 'applicability',
    occurrence,
    applicability,
  })
}

/**
 * Preserves declaration occurrence identity and authored source evidence.
 */
export function createExplanationDeclarationEvidence(
  candidate: ContextualDeclarationCandidate,
): ExplanationDeclarationEvidence {
  const { declaration } = candidate

  const evidence = {
    kind: 'declaration' as const,
    declarationKey: candidate.key,
    sourceKey: candidate.sourceKey,
    location: declaration.location,
    ...(declaration.propertyLocation === undefined
      ? {}
      : { propertyLocation: declaration.propertyLocation }),
    ...(declaration.valueLocation === undefined
      ? {}
      : { valueLocation: declaration.valueLocation }),
    provenance: declaration.provenance,
  }

  if (candidate.kind === 'stylesheet') {
    return Object.freeze({
      ...evidence,
      origin: 'stylesheet',
      occurrenceKey: candidate.occurrence.key,
      selectorLocation: candidate.selector.location,
      selectorProvenance: candidate.selector.provenance,
    })
  }

  return Object.freeze({
    ...evidence,
    origin: 'inline',
    inlineStyleKey: candidate.inlineStyle.key,
    finding: candidate.inlineStyle.analysis.finding,
  })
}

/**
 * Preserves authored inline style evidence independently of whether
 * its declarations could be interpreted.
 */
export function createExplanationInlineStyleEvidence(
  inlineStyle: ContextualInlineStyleAssociation,
): ExplanationInlineStyleEvidence {
  return Object.freeze({
    kind: 'inline-style',
    inlineStyleKey: inlineStyle.key,
    location: inlineStyle.analysis.finding.location,
    finding: inlineStyle.analysis.finding,
  })
}
