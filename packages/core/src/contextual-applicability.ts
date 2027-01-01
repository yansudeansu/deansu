import type {
  AnalysisDiagnostic,
  StyleCondition,
  StyleRule,
  StyleSelector,
  StylesheetApplicability,
} from '@deansu/contracts'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import type { ContextualSelectorMatch } from './contextual-selector-outcome.js'
import {
  evaluateContextualStyleScope,
  type ContextualStyleScope,
} from './contextual-style-scope.js'
import type { ContextualStylesheetOccurrence } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupContextKey } from './markup-context-identity.js'
import { getSourceLocationKey, getStyleSelectorKey } from './style-identity.js'
import { getStylesheetImportDiagnostic } from './stylesheet-import-eligibility.js'
import { matchContextualSelectorPattern } from './selector-match.js'
import { combineRequiredMatches } from './selector-match-outcome.js'

export type ContextualApplicabilityOutcome = ContextualSelectorMatch | 'outside-scope' | 'inactive'

export interface ContextualSelectorApplicability {
  readonly selector: StyleSelector
  readonly outcome: ContextualApplicabilityOutcome
  readonly selectorMatch: ContextualSelectorMatch
  readonly activation: ContextualSelectorMatch
  readonly association: ContextualSelectorMatch
  readonly presence: ContextualSelectorMatch
  readonly scope: ContextualStyleScope
  readonly conditions: readonly StyleCondition[]
  readonly importDiagnostics: readonly AnalysisDiagnostic[]
  readonly selectorContext: Pick<StyleRule, 'selectorOrigin' | 'nesting'>
}

export function evaluateStylesheetActivation(
  applicability: StylesheetApplicability | undefined,
): ContextualSelectorMatch {
  let outcome: ContextualSelectorMatch = applicability?.conditions.length ? 'conditional' : 'match'

  for (const limitation of applicability?.limitations ?? []) {
    const current: ContextualSelectorMatch =
      limitation.kind === 'inert' || limitation.kind === 'disabled'
        ? 'no-match'
        : limitation.kind === 'unsupported'
          ? 'unsupported'
          : 'conditional'

    outcome = combineRequiredMatches(outcome, current)
  }

  return outcome
}

/**
 * Preserves activation restrictions throughout an authored
 * stylesheet import chain.
 */
function collectImportActivationDiagnostics(
  occurrence: ContextualStylesheetOccurrence,
): readonly AnalysisDiagnostic[] {
  const diagnostics: AnalysisDiagnostic[] = []

  if (occurrence.occurrence.kind === 'imported') {
    for (const { reference } of occurrence.occurrence.analysis.importChain) {
      const diagnostic = getStylesheetImportDiagnostic(reference)

      if (diagnostic !== undefined) {
        diagnostics.push(Object.freeze(diagnostic))
      }
    }
  }

  return Object.freeze(diagnostics)
}

function resolveContextualStylesheetActivation(
  occurrence: ContextualStylesheetOccurrence,
  importDiagnostics: readonly AnalysisDiagnostic[],
): ContextualSelectorMatch {
  const activation = evaluateStylesheetActivation(occurrence.resource.applicability)

  return importDiagnostics.length > 0
    ? combineRequiredMatches(activation, 'unsupported')
    : activation
}

export function evaluateContextualStylesheetActivation(
  occurrence: ContextualStylesheetOccurrence,
): ContextualSelectorMatch {
  return resolveContextualStylesheetActivation(
    occurrence,
    collectImportActivationDiagnostics(occurrence),
  )
}

export function evaluateMarkupTargetPresence(target: MarkupTarget): ContextualSelectorMatch {
  const { context, element } = target

  if (context.status === 'unavailable') {
    return 'uncertain'
  }

  if (element.identity !== undefined && element.identity !== 'native') {
    return 'uncertain'
  }

  switch (element.structuralEvidence?.presence) {
    case 'established':
      return context.status === 'complete' ? 'match' : 'uncertain'
    case 'conditional':
      return 'conditional'
    case 'inert':
      return 'no-match'
    case 'unknown':
      return 'uncertain'
    case undefined:
      return 'uncertain'
  }
}

function belongsToContext(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
): boolean {
  if (occurrence.contextKey !== getMarkupContextKey(target.context)) {
    return false
  }

  const ownerUri = occurrence.resource.location.uri

  if (occurrence.relatedModuleUri === undefined) {
    return ownerUri === target.context.ownerUri
  }

  return (
    ownerUri !== target.context.ownerUri &&
    ownerUri === occurrence.relatedModuleUri &&
    (occurrence.association === 'uncertain' ||
      (occurrence.association === 'established' &&
        (occurrence.moduleSequenceIndex !== undefined ||
          occurrence.moduleInclusionEstablished === true))) &&
    occurrence.resource.scopes.length > 0 &&
    occurrence.resource.scopes.every(({ kind }) => kind === 'global')
  )
}

function evaluateAssociation(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
  scope: ContextualStyleScope,
): ContextualSelectorMatch {
  if (!belongsToContext(target, occurrence)) {
    return 'uncertain'
  }

  if (occurrence.association === 'established') {
    return 'match'
  }

  if (occurrence.relatedModuleUri !== undefined) {
    return 'uncertain'
  }

  const owner = occurrence.resource.component

  if (
    owner !== undefined &&
    scope.component !== undefined &&
    getSourceLocationKey(owner) === getSourceLocationKey(scope.component)
  ) {
    return 'match'
  }

  return 'uncertain'
}

/**
 * Determines whether a selector has a supported authored
 * or inherited nesting context.
 */
function hasSupportedSelectorContext(rule: StyleRule, selector: StyleSelector): boolean {
  if (rule.nesting === undefined) {
    return false
  }

  if (rule.selectorOrigin === 'authored') {
    return true
  }

  if (rule.selectorOrigin !== 'inherited') {
    return false
  }

  const owner = rule.nesting.at(-1)

  if (owner === undefined) {
    return false
  }

  const selectorKey = getStyleSelectorKey(selector)

  return owner.selectors.some((candidate) => getStyleSelectorKey(candidate) === selectorKey)
}

export function evaluateContextualSelectorApplicability(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
  rule: StyleRule,
  selector: StyleSelector,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): ContextualSelectorApplicability {
  const scope = evaluateContextualStyleScope(target, occurrence, rule, selector, interpretations)

  const conditions = Object.freeze([...(scope.applicability?.conditions ?? []), ...rule.conditions])

  const importDiagnostics = collectImportActivationDiagnostics(occurrence)
  const activation = resolveContextualStylesheetActivation(occurrence, importDiagnostics)
  const association = evaluateAssociation(target, occurrence, scope)
  const presence = evaluateMarkupTargetPresence(target)

  const selectorMatch: ContextualSelectorMatch =
    target.context.status !== 'complete' ||
    target.element.identity !== 'native' ||
    target.element.structuralEvidence?.presence === 'unknown'
      ? 'uncertain'
      : scope.boundaries.length > 0
        ? 'uncertain'
        : !hasSupportedSelectorContext(rule, selector)
          ? 'unsupported'
          : matchContextualSelectorPattern(selector.pattern, target.path)

  let outcome: ContextualApplicabilityOutcome

  if (!belongsToContext(target, occurrence)) {
    outcome = 'uncertain'
  } else if (activation === 'no-match' || presence === 'no-match') {
    outcome = 'inactive'
  } else if (scope.compatibility === 'restricted') {
    outcome = 'outside-scope'
  } else {
    const scopeMatch: ContextualSelectorMatch =
      scope.compatibility === 'potential' ? 'match' : 'uncertain'

    const conditionMatch: ContextualSelectorMatch = conditions.length > 0 ? 'conditional' : 'match'

    outcome = [
      association,
      presence,
      activation,
      scopeMatch,
      conditionMatch,
    ].reduce<ContextualSelectorMatch>(
      (current, constraint) => combineRequiredMatches(current, constraint),
      selectorMatch,
    )
  }

  return Object.freeze({
    selector,
    outcome,
    selectorMatch,
    activation,
    association,
    presence,
    scope,
    conditions,
    importDiagnostics,
    selectorContext: Object.freeze({
      ...(rule.selectorOrigin === undefined ? {} : { selectorOrigin: rule.selectorOrigin }),
      ...(rule.nesting === undefined ? {} : { nesting: rule.nesting }),
    }),
  })
}

export function evaluateContextualRuleApplicability(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
  rule: StyleRule,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): readonly ContextualSelectorApplicability[] {
  return Object.freeze(
    rule.selectors.map((selector) =>
      evaluateContextualSelectorApplicability(target, occurrence, rule, selector, interpretations),
    ),
  )
}
