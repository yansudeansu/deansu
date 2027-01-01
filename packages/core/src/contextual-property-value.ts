import {
  resolveContextualCustomPropertyReference,
  type ContextualCustomPropertyReferenceResolution,
  type ContextualCustomPropertyValueOptions,
} from './contextual-custom-property-value.js'
import type { ContextualPropertyRanking } from './contextual-declaration-priority.js'
import type { ContextualStylesheetAssociation } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupTargetKey } from './markup-context-identity.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import { getContextualDeclarationKey } from './style-identity.js'

export type ContextualPropertyValueLimitation =
  | 'ranking-unresolved'
  | 'unsupported-declaration'
  | 'reference-evidence-unavailable'
  | 'source-unavailable'
  | 'unsupported-value-structure'
  | 'reference-unresolved'

interface ContextualPropertyValueEvidence {
  readonly ranking: ContextualPropertyRanking
  readonly authoredValue?: string
  readonly references: readonly ContextualCustomPropertyReferenceResolution[]
}

export type ContextualPropertyValueResult =
  | (ContextualPropertyValueEvidence & {
      readonly status: 'substituted'
      readonly value: string
    })
  | (ContextualPropertyValueEvidence & {
      readonly status: 'not-applicable'
    })
  | (ContextualPropertyValueEvidence & {
      readonly status: 'unresolved'
      readonly reason: ContextualPropertyValueLimitation
    })

/**
 * Substitutes supported references within an established declaration.
 *
 * Uses the winning stylesheet occurrence and original reference ranges.
 * The initial implementation supports complete var() expressions and
 * whitespace-separated sequences of those expressions.
 *
 * Substitution does not establish consumer grammar or computed-value validity.
 */
export function substituteContextualPropertyValue(
  target: MarkupTarget,
  association: ContextualStylesheetAssociation,
  ranking: ContextualPropertyRanking,
  project: ProjectAnalysisResult,
  options: ContextualCustomPropertyValueOptions = {},
): ContextualPropertyValueResult {
  if (
    ranking.targetKey !== getMarkupTargetKey(target) ||
    ranking.contextKey !== association.contextKey
  ) {
    throw new Error('Ranking does not belong to the supplied markup target')
  }

  const candidate = ranking.leading
  const authoredValue = candidate?.declaration.value
  const evidence = {
    ranking,
    ...(authoredValue === undefined ? {} : { authoredValue }),
    references: Object.freeze([]),
  }

  function unresolved(
    reason: ContextualPropertyValueLimitation,
    references: readonly ContextualCustomPropertyReferenceResolution[] = [],
  ): ContextualPropertyValueResult {
    return Object.freeze({
      ...evidence,
      status: 'unresolved',
      reason,
      references: Object.freeze([...references]),
    })
  }

  if (ranking.status !== 'established' || candidate === undefined) {
    return unresolved('ranking-unresolved')
  }

  if (candidate.kind !== 'stylesheet' || candidate.propertyRelationship !== 'direct') {
    return unresolved('unsupported-declaration')
  }

  const findings = candidate.occurrence.occurrence.analysis.result.customProperties

  if (!findings) {
    return unresolved('reference-evidence-unavailable')
  }

  const key = getContextualDeclarationKey(candidate.declaration, candidate.rule.scopes)

  const references = findings.references
    .filter(
      (reference) =>
        getContextualDeclarationKey(reference.declaration, reference.context.scopes) === key,
    )
    .toSorted(
      (first, second) =>
        first.functionLocation.range.start.offset - second.functionLocation.range.start.offset,
    )

  if (!references.length) {
    return Object.freeze({ ...evidence, status: 'not-applicable' })
  }

  const location = candidate.declaration.valueLocation
  const document = project.sourceDocuments.find(({ uri }) => uri === location?.uri)

  if (!location || !document) {
    return unresolved('source-unavailable')
  }

  const start = location.range.start.offset
  const end = location.range.end.offset
  const original = document.content.slice(start, end)

  if (
    start < 0 ||
    end < start ||
    end > document.content.length ||
    original.trim() !== candidate.declaration.value.trim()
  ) {
    return unresolved('source-unavailable')
  }

  let previous = start

  for (const reference of references) {
    const { uri, range } = reference.functionLocation
    const referenceStart = range.start.offset
    const referenceEnd = range.end.offset
    const separator = document.content.slice(previous, referenceStart)

    if (
      uri !== location.uri ||
      referenceStart < previous ||
      referenceEnd <= referenceStart ||
      referenceEnd > end ||
      separator.trim() !== '' ||
      (previous !== start && separator.length === 0)
    ) {
      return unresolved('unsupported-value-structure')
    }

    previous = referenceEnd
  }

  if (document.content.slice(previous, end).trim() !== '') {
    return unresolved('unsupported-value-structure')
  }

  const resolutions = references.map((reference) =>
    resolveContextualCustomPropertyReference(
      target,
      association,
      reference,
      project.componentStyleBoundaries,
      project,
      options,
    ),
  )

  const values: string[] = []

  for (const resolution of resolutions) {
    if (resolution.status !== 'substituted') {
      return unresolved('reference-unresolved', resolutions)
    }

    values.push(resolution.value)
  }

  return Object.freeze({
    ...evidence,
    references: Object.freeze(resolutions),
    status: 'substituted',
    value: values.join(' ').trim(),
  })
}
