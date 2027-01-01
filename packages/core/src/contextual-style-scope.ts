import type {
  SelectorBoundary,
  SourceLocation,
  StyleRule,
  StyleScope,
  StyleSelector,
  StylesheetApplicability,
} from '@deansu/contracts'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import type { ContextualStylesheetOccurrence } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { evaluateClassScopeCompatibility, type ScopeCompatibility } from './scope-compatibility.js'
import { getSourceLocationKey, getStyleScopesKey, getStylingFindingsKey } from './style-identity.js'

export interface ContextualStyleScope {
  readonly compatibility: ScopeCompatibility
  readonly component?: SourceLocation
  readonly scopes: readonly StyleScope[]
  readonly boundaries: readonly SelectorBoundary[]
  readonly applicability?: StylesheetApplicability
}

/**
 * Resolves authored ownership without treating an entire
 * framework document as a single component.
 */
export function getMarkupTargetComponent(target: MarkupTarget): SourceLocation | undefined {
  const { context, element } = target

  if (context.kind === 'external-template') {
    const owner = context.analysis.reference.component

    if (
      element.component !== undefined &&
      getSourceLocationKey(element.component) !== getSourceLocationKey(owner)
    ) {
      return undefined
    }

    return owner
  }

  return element.component
}

/**
 * Finds boundary evidence for this exact selector and
 * contextual stylesheet interpretation.
 */
export function getContextualSelectorBoundaries(
  occurrence: ContextualStylesheetOccurrence,
  selector: StyleSelector,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): readonly SelectorBoundary[] {
  const { resource } = occurrence

  if (resource.component === undefined) {
    return Object.freeze([])
  }

  const ownerKey = getSourceLocationKey(resource.component)
  const selectorKey = getSourceLocationKey(selector.location)
  const scopesKey = getStyleScopesKey(resource.scopes)
  const result = occurrence.occurrence.analysis.result

  const boundaries: SelectorBoundary[] = []
  const seen = new Set<string>()

  for (const interpretation of interpretations) {
    if (
      interpretation.frameworkId !== resource.frameworkId ||
      getSourceLocationKey(interpretation.component) !== ownerKey ||
      getStyleScopesKey(interpretation.scopes) !== scopesKey ||
      (interpretation.result !== result &&
        getStylingFindingsKey(interpretation.result) !== getStylingFindingsKey(result))
    ) {
      continue
    }

    for (const boundary of interpretation.findings.boundaries) {
      if (
        getSourceLocationKey(boundary.selectorLocation) !== selectorKey ||
        getSourceLocationKey(boundary.owner) !== ownerKey
      ) {
        continue
      }

      const key = JSON.stringify([boundary.kind, getSourceLocationKey(boundary.location)])

      if (!seen.has(key)) {
        seen.add(key)
        boundaries.push(boundary)
      }
    }
  }

  return Object.freeze(boundaries)
}

/**
 * Evaluates scope compatibility independently of selector
 * matching, resource activation and cascade priority.
 */
export function evaluateContextualStyleScope(
  target: MarkupTarget,
  occurrence: ContextualStylesheetOccurrence,
  rule: StyleRule,
  selector: StyleSelector,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): ContextualStyleScope {
  const component = getMarkupTargetComponent(target)
  const boundaries = getContextualSelectorBoundaries(occurrence, selector, interpretations)

  const targetFrameworkId =
    target.element.frameworkId ??
    (target.context.kind === 'external-template'
      ? target.context.analysis.reference.frameworkId
      : undefined)

  const resourceFrameworkId = occurrence.resource.frameworkId

  const incompatibleFrameworkOwnership =
    targetFrameworkId !== undefined &&
    resourceFrameworkId !== undefined &&
    targetFrameworkId !== resourceFrameworkId &&
    rule.scopes.some((scope) => scope.kind === 'component')

  const compatibility = incompatibleFrameworkOwnership
    ? 'restricted'
    : evaluateClassScopeCompatibility(rule.scopes, component === undefined ? {} : { component })

  return Object.freeze({
    compatibility:
      boundaries.length > 0 && !incompatibleFrameworkOwnership ? 'uncertain' : compatibility,
    ...(component === undefined ? {} : { component }),
    scopes: rule.scopes,
    boundaries,
    ...(occurrence.resource.applicability === undefined
      ? {}
      : { applicability: occurrence.resource.applicability }),
  })
}
