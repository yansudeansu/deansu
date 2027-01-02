import type {
  SelectorSpecificity,
  StyleConflictCandidate,
  StyleDeclaration,
} from '@deansu/contracts'
import {
  collectContextualInlineStyles,
  type ContextualInlineStyleAssociation,
  type ContextualInlineStyleSource,
} from './contextual-inline-styles.js'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  evaluateContextualRuleApplicability,
  type ContextualSelectorApplicability,
} from './contextual-applicability.js'
import type {
  ContextualStylesheetAssociation,
  ContextualStylesheetOccurrence,
} from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupContextKey, getMarkupTargetKey } from './markup-context-identity.js'
import {
  compareDeclarationPriority,
  getDeclarationPriorityReason,
  type DeclarationPriorityReason,
} from './priority-comparison.js'
import {
  compareConditionalCandidatePriority,
  type ConditionalPriorityReason,
} from './conditional-priority.js'
import {
  getContextualPropertyRelationship,
  type ContextualPropertyRelationship,
} from './contextual-property-relationship.js'
import {
  getDeclarationOccurrenceKey,
  getDeclarationSourceKey,
  getSourceLocationKey,
} from './style-identity.js'
import { getAffectedProperties, hasCompleteAffectedPropertyCoverage } from './property-overlap.js'
import type { ProjectStylesheetOrder } from './stylesheet-order.js'

export type ContextualPriorityLimitation =
  | 'missing-specificity'
  | 'selector-provenance'
  | 'rule-provenance'
  | 'selector-origin'
  | 'unknown-nesting'
  | 'unknown-layers'
  | 'cascade-layer'
  | 'declaration-provenance'
  | 'property-overlap'
  | 'shorthand-value'
  | 'grammar-mismatch'
  | 'cascade-rollback'

interface ContextualDeclarationCandidateBase {
  readonly key: string
  readonly sourceKey: string
  readonly declaration: StyleDeclaration
  readonly declarationIndex: number
  readonly propertyRelationship: ContextualPropertyRelationship
  readonly priorityLimitations: readonly ContextualPriorityLimitation[]
}

export interface ContextualStylesheetDeclarationCandidate
  extends ContextualDeclarationCandidateBase, StyleConflictCandidate {
  readonly kind: 'stylesheet'
  readonly occurrence: ContextualStylesheetOccurrence
  readonly ruleIndex: number
  readonly applicability: ContextualSelectorApplicability
  readonly selectorApplicability: readonly ContextualSelectorApplicability[]
}

export interface ContextualInlineDeclarationCandidate extends ContextualDeclarationCandidateBase {
  readonly kind: 'inline'
  readonly inlineStyle: ContextualInlineStyleAssociation
}

export type ContextualDeclarationCandidate =
  ContextualStylesheetDeclarationCandidate | ContextualInlineDeclarationCandidate

type ContextualDeclarationCandidateEvidence =
  | Omit<ContextualStylesheetDeclarationCandidate, 'priorityLimitations'>
  | Omit<ContextualInlineDeclarationCandidate, 'priorityLimitations'>

export type ContextualPriorityStatus =
  'established' | 'conditional' | 'uncertain' | 'unsupported' | 'empty'

/**
 * Preserves the relevance of an independently evaluated conditional
 * selector alternative to the unconditional leading declaration.
 */
export interface ContextualConditionalComparison {
  readonly candidate: ContextualStylesheetDeclarationCandidate
  readonly couldOverride: boolean
  readonly reason: ConditionalPriorityReason | 'no-leading-declaration' | 'same-declaration'
}

/**
 * Contextual restrictions that prevent authored ordering evidence
 * from establishing contextual declaration order.
 */
export type ContextualOrderLimitation =
  | {
      readonly reason: 'runtime-order-unavailable'
      readonly context: MarkupTarget['context']
    }
  | {
      readonly reason: 'multiple-inline-styles'
      readonly inlineStyles: readonly ContextualInlineStyleAssociation[]
    }

/**
 * Establishes an individual declaration's ineffectiveness within the
 * supported authored cascade independently of the final ranking.
 */
export interface ContextualEstablishedOverride {
  readonly candidate: ContextualDeclarationCandidate
  readonly overriding: ContextualDeclarationCandidate
  readonly reason: DeclarationPriorityReason
  readonly declarationWide: boolean
}

export interface ContextualPropertyRanking {
  readonly contextKey: string
  readonly targetKey: string
  readonly property: string
  readonly status: ContextualPriorityStatus
  readonly orderEstablished: boolean
  readonly stylesheetOrder: ProjectStylesheetOrder
  readonly orderLimitations: readonly ContextualOrderLimitation[]
  readonly unresolvedInlineStyles: readonly ContextualInlineStyleAssociation[]
  readonly leading: ContextualDeclarationCandidate | undefined
  readonly lowerPriority: readonly {
    readonly candidate: ContextualDeclarationCandidate
    readonly reason: DeclarationPriorityReason
  }[]
  readonly conditional: readonly ContextualDeclarationCandidate[]
  readonly establishedOverrides?: readonly ContextualEstablishedOverride[]
  readonly conditionalComparisons: readonly ContextualConditionalComparison[]
  readonly uncertain: readonly ContextualDeclarationCandidate[]
  readonly unsupported: readonly ContextualDeclarationCandidate[]
  readonly excluded: readonly ContextualDeclarationCandidate[]
}

interface ComparableStylesheetCandidate extends ContextualStylesheetDeclarationCandidate {
  readonly specificity: SelectorSpecificity
}

interface ComparableInlineCandidate extends ContextualInlineDeclarationCandidate {
  readonly inline: true
}

type ComparableCandidate = ComparableStylesheetCandidate | ComparableInlineCandidate

/**
 * Consolidates selector alternatives within a result category.
 *
 * The strongest available selector represents the declaration while
 * selectorApplicability retains every independently evaluated selector.
 */
function consolidateCandidates(
  candidates: readonly ContextualDeclarationCandidate[],
): readonly ContextualDeclarationCandidate[] {
  const unique = new Map<string, ContextualDeclarationCandidate>()

  for (const candidate of candidates) {
    const previous = unique.get(candidate.key)
    if (candidate.kind === 'inline') {
      unique.set(candidate.key, candidate)
      continue
    }

    const specificity = candidate.selector.specificity
    const previousSpecificity =
      previous?.kind === 'stylesheet' ? previous.selector.specificity : undefined

    if (
      previous === undefined ||
      (specificity !== undefined &&
        (previousSpecificity === undefined ||
          compareDeclarationPriority(
            { declaration: candidate.declaration, specificity },
            {
              declaration: previous.declaration,
              specificity: previousSpecificity,
            },
          ) > 0))
    ) {
      unique.set(candidate.key, candidate)
    }
  }

  return Object.freeze([...unique.values()])
}

function compareSourceOrder(
  first: ContextualDeclarationCandidate,
  second: ContextualDeclarationCandidate,
): number {
  if (first.kind === 'inline' && second.kind === 'inline') {
    return first.inlineStyle.key === second.inlineStyle.key
      ? first.declarationIndex - second.declarationIndex
      : 0
  }

  if (first.kind !== 'stylesheet' || second.kind !== 'stylesheet') {
    return 0
  }

  const firstSequence = first.occurrence.moduleSequenceIndex
  const secondSequence = second.occurrence.moduleSequenceIndex

  const stylesheetOrder =
    firstSequence !== undefined && secondSequence !== undefined
      ? firstSequence - secondSequence
      : first.occurrence.authoredIndex - second.occurrence.authoredIndex

  return (
    stylesheetOrder ||
    first.ruleIndex - second.ruleIndex ||
    first.declarationIndex - second.declarationIndex
  )
}

/**
 * Unknown inter-stylesheet order does not invalidate ordering inside
 * an individual stylesheet or inline declaration list.
 */
function getEstablishedSourceOrder(
  first: ContextualDeclarationCandidate,
  second: ContextualDeclarationCandidate,
  orderEstablished: boolean,
): number | undefined {
  if (
    first.kind === 'inline' &&
    second.kind === 'inline' &&
    first.inlineStyle.key === second.inlineStyle.key
  ) {
    return compareSourceOrder(first, second)
  }

  if (
    first.kind === 'stylesheet' &&
    second.kind === 'stylesheet' &&
    first.occurrence.key === second.occurrence.key
  ) {
    return compareSourceOrder(first, second)
  }

  return orderEstablished ? compareSourceOrder(first, second) : undefined
}

function compareCandidates(first: ComparableCandidate, second: ComparableCandidate): number {
  return compareDeclarationPriority(first, second) || compareSourceOrder(first, second)
}

/**
 * Retains the limitations that prevent supported priority comparison.
 *
 * Applicability remains independent of these priority limitations.
 */
function getPriorityLimitations(
  candidate: ContextualDeclarationCandidateEvidence,
): readonly ContextualPriorityLimitation[] {
  const { declaration } = candidate
  const limitations: ContextualPriorityLimitation[] = []

  if (candidate.kind === 'stylesheet') {
    const { rule, selector } = candidate

    if (selector.specificity === undefined) {
      limitations.push('missing-specificity')
    }

    if (selector.provenance.kind !== 'authored') {
      limitations.push('selector-provenance')
    }

    if (rule.provenance.kind !== 'authored') {
      limitations.push('rule-provenance')
    }

    if (rule.selectorOrigin !== 'authored' && rule.selectorOrigin !== 'inherited') {
      limitations.push('selector-origin')
    }

    if (rule.nesting === undefined) {
      limitations.push('unknown-nesting')
    }

    if (rule.layers === undefined) {
      limitations.push('unknown-layers')
    } else if (rule.layers.length > 0) {
      limitations.push('cascade-layer')
    }
  }

  if (declaration.provenance.kind !== 'authored') {
    limitations.push('declaration-provenance')
  }

  if (candidate.propertyRelationship === 'overlapping') {
    limitations.push('property-overlap')
  }

  if (
    candidate.propertyRelationship === 'shorthand' &&
    declaration.valueEvidence !== 'grammar-matched'
  ) {
    limitations.push('shorthand-value')
  }

  if (declaration.valueEvidence === 'grammar-mismatch') {
    limitations.push('grammar-mismatch')
  }

  if (
    declaration.cssWideKeyword === 'revert' ||
    declaration.cssWideKeyword === 'revert-layer' ||
    /^(?:revert|revert-layer)$/i.test(declaration.value.trim())
  ) {
    limitations.push('cascade-rollback')
  }

  return Object.freeze(limitations)
}

function hasOrdinaryGlobalScope(candidate: ComparableCandidate): boolean {
  if (candidate.kind === 'inline') {
    return true
  }

  const { scope } = candidate.applicability

  return (
    scope.compatibility === 'potential' &&
    scope.boundaries.length === 0 &&
    scope.scopes.length > 0 &&
    scope.scopes.every(({ kind }) => kind === 'global')
  )
}

/**
 * Identical authored selectors within one component stylesheet share
 * the same scope transformation. Different scoped selectors require
 * separate framework specificity evidence.
 */
function hasEquivalentComponentScope(
  first: ComparableCandidate,
  second: ComparableCandidate,
): boolean {
  if (first.kind !== 'stylesheet' || second.kind !== 'stylesheet') {
    return false
  }

  const left = first.applicability.scope
  const right = second.applicability.scope

  return (
    first.occurrence.key === second.occurrence.key &&
    first.selector.text === second.selector.text &&
    first.rule.selectorOrigin === 'authored' &&
    second.rule.selectorOrigin === 'authored' &&
    first.rule.nesting?.length === 0 &&
    second.rule.nesting?.length === 0 &&
    left.compatibility === 'potential' &&
    right.compatibility === 'potential' &&
    left.boundaries.length === 0 &&
    right.boundaries.length === 0 &&
    left.component !== undefined &&
    right.component !== undefined &&
    getSourceLocationKey(left.component) === getSourceLocationKey(right.component) &&
    [left, right].every(
      ({ scopes }) =>
        scopes.some(({ kind }) => kind === 'component') &&
        scopes.every(({ kind }) => kind === 'component' || kind === 'global'),
    )
  )
}

function getEstablishedPriorityReason(
  first: ComparableCandidate,
  second: ComparableCandidate,
  orderEstablished: boolean,
): DeclarationPriorityReason | undefined {
  if (
    !(hasOrdinaryGlobalScope(first) && hasOrdinaryGlobalScope(second)) &&
    !hasEquivalentComponentScope(first, second)
  ) {
    return undefined
  }

  const comparison = compareDeclarationPriority(first, second)

  if (comparison > 0) {
    return getDeclarationPriorityReason(first, second)
  }

  if (comparison < 0) {
    return undefined
  }

  const sourceOrder = getEstablishedSourceOrder(first, second, orderEstablished)

  return sourceOrder !== undefined && sourceOrder > 0 ? 'source-order' : undefined
}

/**
 * An uncertain stylesheet association is not a potential winner when
 * every applicable selector alternative is established as lower priority.
 */
function canCompareAlternative(evidence: ContextualSelectorApplicability): boolean {
  return (
    evidence.outcome === 'match' ||
    (evidence.outcome === 'uncertain' &&
      evidence.association === 'uncertain' &&
      evidence.activation === 'match' &&
      evidence.presence === 'match' &&
      evidence.selectorMatch === 'match' &&
      evidence.scope.compatibility === 'potential' &&
      evidence.scope.boundaries.length === 0 &&
      evidence.conditions.length === 0 &&
      evidence.importDiagnostics.length === 0)
  )
}

function getEstablishedOverride(
  first: ComparableCandidate,
  candidate: ContextualDeclarationCandidate,
  orderEstablished: boolean,
): ContextualEstablishedOverride | undefined {
  if (
    first.key === candidate.key ||
    first.declaration.valueEvidence !== 'grammar-matched' ||
    candidate.priorityLimitations.length > 0
  ) {
    return undefined
  }

  let reason: DeclarationPriorityReason | undefined

  if (candidate.kind === 'inline') {
    if (candidate.inlineStyle.analysis.status !== 'complete') {
      return undefined
    }

    reason = getEstablishedPriorityReason(first, { ...candidate, inline: true }, orderEstablished)
  } else {
    for (const evidence of candidate.selectorApplicability) {
      if (
        evidence.outcome === 'no-match' ||
        evidence.outcome === 'outside-scope' ||
        evidence.outcome === 'inactive'
      ) {
        continue
      }

      if (!canCompareAlternative(evidence) || evidence.selector.specificity === undefined) {
        return undefined
      }

      const alternative = {
        ...candidate,
        selector: evidence.selector,
        applicability: evidence,
        specificity: evidence.selector.specificity,
      }

      if (getPriorityLimitations(alternative).length > 0) {
        return undefined
      }

      const alternativeReason = getEstablishedPriorityReason(first, alternative, orderEstablished)

      if (alternativeReason === undefined) {
        return undefined
      }

      if (reason === undefined || alternativeReason === 'source-order') {
        reason = alternativeReason
      }
    }
  }

  if (reason === undefined) {
    return undefined
  }

  return Object.freeze({
    candidate,
    overriding: first,
    reason,
    declarationWide:
      candidate.propertyRelationship === 'direct' &&
      hasCompleteAffectedPropertyCoverage(candidate.declaration) &&
      getAffectedProperties(candidate.declaration).length === 1,
  })
}

/**
 * Ranks supported stylesheet and inline declarations for one authored markup target.
 *
 * Authored occurrence order is retained independently of runtime order.
 * This query does not establish computed values or runtime style bindings.
 */
export function rankContextualPropertyDeclarations(
  target: MarkupTarget,
  association: ContextualStylesheetAssociation,
  property: string,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
  inlineSource: ContextualInlineStyleSource,
): ContextualPropertyRanking {
  const contextKey = getMarkupContextKey(target.context)
  const targetKey = getMarkupTargetKey(target)

  if (association.contextKey !== contextKey) {
    throw new Error('Stylesheet association does not belong to the markup target context')
  }

  const inlineStyles = collectContextualInlineStyles(inlineSource, target)
  const unresolvedInlineStyles = Object.freeze(
    inlineStyles.filter(({ analysis }) => analysis.status !== 'complete'),
  )

  const orderLimitations: ContextualOrderLimitation[] = []

  if (inlineStyles.length > 1) {
    orderLimitations.push(
      Object.freeze({
        reason: 'multiple-inline-styles',
        inlineStyles: Object.freeze([...inlineStyles]),
      }),
    )
  }

  if (
    association.moduleStylesheetProfile === undefined &&
    (target.context.kind !== 'document' || target.context.analysis.document.languageId !== 'html')
  ) {
    orderLimitations.push(
      Object.freeze({
        reason: 'runtime-order-unavailable',
        context: target.context,
      }),
    )
  }

  const orderEstablished = orderLimitations.length === 0 && association.order.status === 'complete'

  const ranked: ComparableCandidate[] = []
  const conditional: ContextualStylesheetDeclarationCandidate[] = []
  const uncertain: ContextualDeclarationCandidate[] = []
  const unsupported: ContextualDeclarationCandidate[] = []
  const excluded: ContextualStylesheetDeclarationCandidate[] = []

  for (const occurrence of association.occurrences) {
    if (occurrence.contextKey !== contextKey) {
      throw new Error('Stylesheet occurrence does not belong to the markup target context')
    }

    const rules = occurrence.occurrence.analysis.result.rules

    for (const [ruleIndex, rule] of rules.entries()) {
      const declarations = rule.declarations.flatMap((declaration, declarationIndex) => {
        const propertyRelationship = getContextualPropertyRelationship(declaration, property)

        return propertyRelationship === undefined
          ? []
          : [{ declaration, declarationIndex, propertyRelationship }]
      })

      if (declarations.length === 0) {
        continue
      }

      const applicability = evaluateContextualRuleApplicability(
        target,
        occurrence,
        rule,
        interpretations,
      )

      for (const { declaration, declarationIndex, propertyRelationship } of declarations) {
        let best: ComparableStylesheetCandidate | undefined

        for (const evidence of applicability) {
          const candidateEvidence = {
            kind: 'stylesheet' as const,
            key: getDeclarationOccurrenceKey(declaration, rule.scopes, occurrence.key),
            sourceKey: getDeclarationSourceKey(declaration),
            rule,
            selector: evidence.selector,
            declaration,
            occurrence,
            ruleIndex,
            declarationIndex,
            applicability: evidence,
            selectorApplicability: applicability,
            propertyRelationship,
          }
          const candidate: ContextualStylesheetDeclarationCandidate = Object.freeze({
            ...candidateEvidence,
            priorityLimitations: getPriorityLimitations(candidateEvidence),
          })

          switch (evidence.outcome) {
            case 'no-match':
            case 'outside-scope':
            case 'inactive':
              excluded.push(candidate)
              continue
            case 'uncertain':
              uncertain.push(candidate)
              continue
            case 'unsupported':
              unsupported.push(candidate)
              continue
          }

          const specificity = candidate.selector.specificity

          if (candidate.priorityLimitations.length > 0 || specificity === undefined) {
            unsupported.push(candidate)
            continue
          }

          if (evidence.outcome === 'conditional') {
            conditional.push(candidate)
            continue
          }

          const comparable = Object.freeze({ ...candidate, specificity })

          if (!best || compareCandidates(comparable, best) > 0) {
            best = comparable
          }
        }

        if (best) {
          ranked.push(best)
        }
      }
    }
  }

  for (const inlineStyle of inlineStyles) {
    for (const [declarationIndex, declaration] of inlineStyle.analysis.declarations.entries()) {
      const propertyRelationship = getContextualPropertyRelationship(declaration, property)

      if (propertyRelationship === undefined) {
        continue
      }

      const sourceKey = getDeclarationSourceKey(declaration)

      const candidateEvidence = {
        kind: 'inline' as const,
        inline: true as const,
        key: JSON.stringify([inlineStyle.key, sourceKey, declarationIndex]),
        sourceKey,
        declaration,
        declarationIndex,
        propertyRelationship,
        inlineStyle,
      }
      const candidate: ComparableInlineCandidate = Object.freeze({
        ...candidateEvidence,
        priorityLimitations: getPriorityLimitations(candidateEvidence),
      })

      if (candidate.priorityLimitations.length > 0) {
        unsupported.push(candidate)
        continue
      }

      if (inlineStyle.analysis.status !== 'complete') {
        uncertain.push(candidate)
        continue
      }

      ranked.push(candidate)
    }
  }

  ranked.sort((first, second) => compareCandidates(second, first))

  const [first, ...rest] = ranked

  const conditionalComparisons = Object.freeze(
    conditional.map((candidate): ContextualConditionalComparison => {
      if (!first) {
        return Object.freeze({
          candidate,
          couldOverride: true,
          reason: 'no-leading-declaration',
        })
      }

      if (candidate.key === first.key) {
        return Object.freeze({
          candidate,
          couldOverride: false,
          reason: 'same-declaration',
        })
      }

      const comparison = compareConditionalCandidatePriority(
        first,
        {
          declaration: candidate.declaration,
          specificity: candidate.selector.specificity,
        },
        getEstablishedSourceOrder(candidate, first, orderEstablished),
      )

      return Object.freeze({ candidate, ...comparison })
    }),
  )

  const establishedOverrides: ContextualEstablishedOverride[] = []

  if (
    first &&
    association.order.status === 'complete' &&
    unsupported.length === 0 &&
    unresolvedInlineStyles.length === 0
  ) {
    for (const candidate of consolidateCandidates([...rest, ...uncertain])) {
      const override = getEstablishedOverride(first, candidate, orderEstablished)

      if (override !== undefined) {
        establishedOverrides.push(override)
      }
    }
  }

  const relevantConditional = conditionalComparisons.some(({ couldOverride }) => couldOverride)

  // Dependency uncertainty does not invalidate a winner when retained
  // inclusion and independent priority comparisons establish that every
  // competing declaration is ineffective.
  const dependencyLimitedRankingEstablished =
    first?.kind === 'stylesheet' &&
    first.occurrence.moduleInclusionEstablished === true &&
    association.moduleStylesheetOrder?.limitations.some(
      ({ reason }) => reason === 'dynamic-dependency' || reason === 'type-specifier-dependent',
    ) === true &&
    association.moduleStylesheetOrder.limitations.every(
      ({ reason }) =>
        reason !== 'unresolved-dynamic-import' && reason !== 'incomplete-dynamic-dependency',
    ) &&
    association.order.status === 'complete' &&
    unsupported.length === 0 &&
    unresolvedInlineStyles.length === 0 &&
    inlineStyles.length <= 1 &&
    consolidateCandidates([...rest, ...uncertain]).every((candidate) =>
      establishedOverrides.some((override) => override.candidate.key === candidate.key),
    )

  // Until all relevant priority dimensions are represented, the supported
  // stylesheet ranking must not be presented as a confirmed winner.
  const status: ContextualPriorityStatus =
    unsupported.length > 0
      ? 'unsupported'
      : unresolvedInlineStyles.length > 0 ||
          ((uncertain.length > 0 || !orderEstablished) && !dependencyLimitedRankingEstablished)
        ? 'uncertain'
        : relevantConditional
          ? 'conditional'
          : ranked.length > 0
            ? 'established'
            : 'empty'

  return Object.freeze({
    contextKey,
    targetKey,
    property,
    status,
    orderEstablished,
    stylesheetOrder: association.order,
    orderLimitations: Object.freeze(orderLimitations),
    unresolvedInlineStyles,
    leading: first,
    lowerPriority: Object.freeze(
      first
        ? rest.map((candidate) =>
            Object.freeze({
              candidate,
              reason: getDeclarationPriorityReason(first, candidate),
            }),
          )
        : [],
    ),
    establishedOverrides: Object.freeze(establishedOverrides),
    conditional: consolidateCandidates(conditional),
    conditionalComparisons,
    uncertain: consolidateCandidates(uncertain),
    unsupported: consolidateCandidates(unsupported),
    excluded: consolidateCandidates(excluded),
  })
}
