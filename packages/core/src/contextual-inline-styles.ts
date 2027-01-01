import type { InlineStyleFinding } from '@deansu/contracts'
import type { InlineStyleAnalysis } from './inline-style-analysis.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupContextKey, getMarkupTargetKey } from './markup-context-identity.js'
import { getSourceLocationKey } from './style-identity.js'

export interface ContextualInlineStyleSource {
  readonly inlineStyles?: readonly InlineStyleAnalysis[]
}

export interface ContextualInlineStyleAssociation {
  readonly key: string
  readonly contextKey: string
  readonly targetKey: string
  readonly analysis: InlineStyleAnalysis
}

/**
 * Associates interpreted inline styles with an authored markup target.
 *
 * External template interpretations retain their own ownership and
 * are never substituted with standalone document interpretations.
 *
 * Association establishes authored attachment, not declaration validity,
 * runtime applicability or cascade priority.
 */
export function collectContextualInlineStyles(
  project: ContextualInlineStyleSource,
  target: MarkupTarget,
): readonly ContextualInlineStyleAssociation[] {
  const { context, element } = target
  const contextKey = getMarkupContextKey(context)
  const targetKey = getMarkupTargetKey(target)

  if (context.status === 'unavailable' || element.origin !== 'authored') {
    return Object.freeze([])
  }

  const interpretations =
    context.kind === 'external-template' ? context.analysis.inlineStyles : project.inlineStyles

  const elementKey = getSourceLocationKey(element.location)
  const associations: ContextualInlineStyleAssociation[] = []

  const frameworkId =
    element.frameworkId ??
    (context.kind === 'external-template' ? context.analysis.reference.frameworkId : undefined)

  function belongsToTarget(finding: InlineStyleFinding): boolean {
    if (
      finding.frameworkId !== frameworkId ||
      finding.location.uri !== context.documentUri ||
      finding.element.uri !== context.documentUri ||
      getSourceLocationKey(finding.element) !== elementKey
    ) {
      return false
    }

    if (
      context.kind === 'external-template' &&
      finding.component !== undefined &&
      getSourceLocationKey(finding.component) !==
        getSourceLocationKey(context.analysis.reference.component)
    ) {
      return false
    }

    return true
  }

  const authoredFindings = (context.analysis.result.inlineStyles ?? []).filter(belongsToTarget)

  const availableInterpretations = (interpretations ?? []).filter(({ finding }) =>
    belongsToTarget(finding),
  )

  function findingKey(finding: InlineStyleFinding): string {
    return JSON.stringify([
      getSourceLocationKey(finding.location),
      finding.component ? getSourceLocationKey(finding.component) : null,
    ])
  }

  for (const finding of authoredFindings) {
    const matches = availableInterpretations.filter(
      (candidate) => findingKey(candidate.finding) === findingKey(finding),
    )

    const analysis: InlineStyleAnalysis =
      matches.length === 1 && matches[0]
        ? matches[0]
        : Object.freeze({
            finding,
            adapterId: null,
            status: 'unsupported',
            declarations: Object.freeze([]),
          })

    associations.push(
      Object.freeze({
        key: JSON.stringify([targetKey, getSourceLocationKey(finding.location)]),
        contextKey,
        targetKey,
        analysis,
      }),
    )
  }

  return Object.freeze(associations)
}
