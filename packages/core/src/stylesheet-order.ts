import type { AnalysisDiagnostic } from '@deansu/contracts'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from './external-style-analysis.js'
import type { ImportedStyleAnalysis } from './imported-style-analysis.js'
import { getStylesheetImportDiagnostic } from './stylesheet-import-eligibility.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import type { ProjectResourceRelationship } from './project-resources.js'
import { getSourceLocationKey, getStyleScopesKey } from './style-identity.js'

/**
 * An authored stylesheet occurrence within a framework document.
 *
 * Source order does not establish runtime stylesheet insertion order
 * or contextual cascade priority.
 */
export type StylesheetRootOccurrence =
  | {
      readonly kind: 'embedded'
      readonly analysis: EmbeddedStyleAnalysis
    }
  | {
      readonly kind: 'external'
      readonly relationship: ProjectResourceRelationship & {
        readonly resource: Extract<
          ProjectResourceRelationship['resource'],
          { readonly kind: 'external-style' }
        >
      }
      readonly analysis?: ExternalStyleAnalysis
    }

/**
 * An individual analyzed stylesheet occurrence in supported import
 * expansion order.
 *
 * Equivalent source documents and styling interpretations may occur
 * more than once.
 */
export type OrderedStylesheetOccurrence =
  | {
      readonly kind: 'embedded'
      readonly analysis: EmbeddedStyleAnalysis
    }
  | {
      readonly kind: 'external'
      readonly analysis: ExternalStyleAnalysis
    }
  | {
      readonly kind: 'imported'
      readonly analysis: ImportedStyleAnalysis
    }

/**
 * Completeness of the available stylesheet ordering evidence.
 *
 * Complete ordering evidence does not establish runtime applicability,
 * full stylesheet validity or contextual cascade priority.
 */
export type StylesheetOrderStatus = 'complete' | 'incomplete' | 'unavailable'

/**
 * Existing analysis evidence that prevents complete authored stylesheet ordering.
 *
 * Unavailable interpretations do not independently establish missing resources.
 */
export type StylesheetOrderLimitation =
  | {
      readonly reason:
        'framework-unavailable' | 'framework-incomplete' | 'external-discovery-unavailable'
      readonly documentUri: string
    }
  | {
      readonly reason: 'occurrence-mismatch'
      readonly resourceKind: 'embedded' | 'external'
      readonly authored: readonly (
        EmbeddedStyleAnalysis['block'] | ExternalStyleAnalysis['reference']
      )[]
      readonly available: readonly StylesheetRootOccurrence[]
    }
  | {
      readonly reason: 'root-interpretation-unavailable' | 'root-interpretation-failed'
      readonly root: StylesheetRootOccurrence
    }
  | {
      readonly reason: 'stylesheet-interpretation-incomplete' | 'import-discovery-unavailable'
      readonly root: StylesheetRootOccurrence
      readonly importChain: ImportedStyleAnalysis['importChain']
    }
  | {
      readonly reason: 'import-resolution-restricted' | 'imported-interpretation-unavailable'
      readonly root: StylesheetRootOccurrence
      readonly importChain: ImportedStyleAnalysis['importChain']
      readonly reference: ImportedStyleAnalysis['importChain'][number]['reference']
    }
  | {
      readonly reason: 'import-unsupported'
      readonly root: StylesheetRootOccurrence
      readonly importChain: ImportedStyleAnalysis['importChain']
      readonly reference: ImportedStyleAnalysis['importChain'][number]['reference']
      readonly diagnostic: AnalysisDiagnostic
    }
  | {
      readonly reason: 'imported-interpretation-failed'
      readonly root: StylesheetRootOccurrence
      readonly analysis: ImportedStyleAnalysis
    }

/**
 * Authored stylesheet occurrences and their supported import expansion
 * within an effective framework document interpretation.
 */
export interface ProjectStylesheetOrder {
  readonly documentUri: string
  readonly status: StylesheetOrderStatus
  readonly limitations: readonly StylesheetOrderLimitation[]
  readonly roots: readonly StylesheetRootOccurrence[]
  readonly orderedStyles: readonly OrderedStylesheetOccurrence[]
}

/**
 * Existing project evidence required to determine stylesheet order.
 */
export type ProjectStylesheetOrderSource = Pick<
  ProjectAnalysisResult,
  | 'effectiveDocuments'
  | 'effectiveEmbeddedStyles'
  | 'externalStyles'
  | 'importedStyles'
  | 'resourceRelationships'
>

/**
 * Collects authored stylesheet occurrences and supported import
 * expansion order for an effective framework document.
 *
 * This query does not resolve resources, execute adapters or establish
 * runtime stylesheet applicability and cascade priority.
 */
export function getProjectStylesheetOrder(
  project: ProjectStylesheetOrderSource,
  documentUri: string,
): ProjectStylesheetOrder {
  const framework = project.effectiveDocuments.find(
    (analysis) => analysis.kind === 'framework' && analysis.document.uri === documentUri,
  )

  if (framework?.kind !== 'framework' || framework.result.status === 'failed') {
    return Object.freeze({
      documentUri,
      status: 'unavailable',
      limitations: Object.freeze([
        Object.freeze({
          reason: 'framework-unavailable' as const,
          documentUri,
        }),
      ]),
      roots: Object.freeze([]),
      orderedStyles: Object.freeze([]),
    })
  }

  const roots: StylesheetRootOccurrence[] = []
  const orderedStyles: OrderedStylesheetOccurrence[] = []
  const consumedExternalStyles = new Set<ExternalStyleAnalysis>()
  const consumedImportedStyles = new Set<ImportedStyleAnalysis>()

  const limitations: StylesheetOrderLimitation[] = []

  if (framework.result.status !== 'complete') {
    limitations.push(
      Object.freeze({
        reason: 'framework-incomplete',
        documentUri,
      }),
    )
  }

  if (framework.result.externalStyleReferences === undefined) {
    limitations.push(
      Object.freeze({
        reason: 'external-discovery-unavailable',
        documentUri,
      }),
    )
  }

  let complete = limitations.length === 0

  for (const analysis of project.effectiveEmbeddedStyles) {
    if (analysis.block.location.uri === documentUri) {
      roots.push(Object.freeze({ kind: 'embedded', analysis }))
    }
  }

  const externalCandidates = new Map<string, ExternalStyleAnalysis[]>()
  const relationshipCounts = new Map<string, number>()

  for (const candidate of project.externalStyles) {
    if (candidate.importerUri !== documentUri) {
      continue
    }

    const key = getExternalOccurrenceKey(candidate.reference, candidate.targetUri)
    const existing = externalCandidates.get(key)

    if (existing === undefined) {
      externalCandidates.set(key, [candidate])
    } else {
      existing.push(candidate)
    }
  }

  for (const relationship of project.resourceRelationships) {
    if (
      relationship.importerUri !== documentUri ||
      !isExternalStyleRelationship(relationship) ||
      relationship.target.kind !== 'resolved'
    ) {
      continue
    }

    const key = getExternalOccurrenceKey(relationship.resource.reference, relationship.target.uri)

    relationshipCounts.set(key, (relationshipCounts.get(key) ?? 0) + 1)
  }

  for (const relationship of project.resourceRelationships) {
    if (relationship.importerUri !== documentUri || !isExternalStyleRelationship(relationship)) {
      continue
    }

    const target = relationship.target
    const reference = relationship.resource.reference

    const key =
      target.kind === 'resolved' ? getExternalOccurrenceKey(reference, target.uri) : undefined

    const candidates = key === undefined ? [] : (externalCandidates.get(key) ?? [])
    const expectedCount = key === undefined ? 0 : relationshipCounts.get(key)

    const availableCandidates = candidates.filter(
      (candidate) => !consumedExternalStyles.has(candidate),
    )

    const analysis =
      candidates.length === expectedCount
        ? (availableCandidates.find((candidate) => candidate.reference === reference) ??
          availableCandidates[0])
        : undefined

    if (analysis !== undefined) {
      consumedExternalStyles.add(analysis)
    }

    roots.push(
      Object.freeze({
        kind: 'external',
        relationship,
        ...(analysis !== undefined ? { analysis } : {}),
      }),
    )
  }

  const authoredEmbeddedKeys = framework.result.styleBlocks.map(getEmbeddedBlockKey)

  const authoredExternalKeys = (framework.result.externalStyleReferences ?? []).map(
    getExternalReferenceKey,
  )

  const availableEmbeddedKeys: string[] = []
  const availableExternalKeys: string[] = []

  for (const root of roots) {
    if (root.kind === 'embedded') {
      availableEmbeddedKeys.push(getEmbeddedBlockKey(root.analysis.block))
    } else {
      availableExternalKeys.push(getExternalReferenceKey(root.relationship.resource.reference))
    }
  }

  if (!hasMatchingOccurrences(authoredEmbeddedKeys, availableEmbeddedKeys)) {
    complete = false
    limitations.push(
      Object.freeze({
        reason: 'occurrence-mismatch',
        resourceKind: 'embedded',
        authored: Object.freeze([...framework.result.styleBlocks]),
        available: Object.freeze(roots.filter(({ kind }) => kind === 'embedded')),
      }),
    )
  }

  if (!hasMatchingOccurrences(authoredExternalKeys, availableExternalKeys)) {
    complete = false
    limitations.push(
      Object.freeze({
        reason: 'occurrence-mismatch',
        resourceKind: 'external',
        authored: Object.freeze([...(framework.result.externalStyleReferences ?? [])]),
        available: Object.freeze(roots.filter(({ kind }) => kind === 'external')),
      }),
    )
  }

  const rootCounts = new Map<string, number>()

  for (const root of roots) {
    const key = getRootOriginKey(root)
    rootCounts.set(key, (rootCounts.get(key) ?? 0) + 1)
  }

  const importedByOrigin = new Map<string, ImportedStyleAnalysis[]>()

  for (const candidate of project.importedStyles) {
    if (candidate.origin.importerUri !== documentUri) {
      continue
    }

    const key = getImportedOriginKey(candidate.origin)
    const existing = importedByOrigin.get(key)

    if (existing === undefined) {
      importedByOrigin.set(key, [candidate])
    } else {
      existing.push(candidate)
    }
  }

  roots.sort((first, second) => getRootSourceOffset(first) - getRootSourceOffset(second))

  for (const root of roots) {
    if (root.analysis === undefined || root.analysis.result.status === 'failed') {
      complete = false
      limitations.push(
        Object.freeze({
          reason:
            root.analysis === undefined
              ? 'root-interpretation-unavailable'
              : 'root-interpretation-failed',
          root,
        }),
      )
      continue
    }

    const origin =
      root.kind === 'embedded' ? root.analysis.block : root.relationship.resource.reference

    const originKey = getRootOriginKey(root)
    const candidates = importedByOrigin.get(originKey) ?? []

    const identityCandidates = candidates.filter((candidate) =>
      matchesRootOriginIdentity(root, candidate.origin),
    )

    const importedStyles = rootCounts.get(originKey) === 1 ? candidates : identityCandidates

    const expansionComplete = appendImportedStyles(
      root.analysis.result,
      root.kind === 'embedded' ? documentUri : root.analysis.targetUri,
      createImportCandidateIndex(importedStyles),
      [],
      orderedStyles,
      consumedImportedStyles,
      origin.resolutionLimitation !== undefined,
      root,
      limitations,
    )

    if (!expansionComplete) {
      complete = false
    }

    if (root.kind === 'embedded') {
      orderedStyles.push(Object.freeze({ kind: 'embedded', analysis: root.analysis }))
    } else {
      orderedStyles.push(Object.freeze({ kind: 'external', analysis: root.analysis }))
    }
  }

  return Object.freeze({
    documentUri,
    status: complete ? 'complete' : 'incomplete',
    limitations: Object.freeze(limitations),
    roots: Object.freeze(roots),
    orderedStyles: Object.freeze(orderedStyles),
  })
}

function isExternalStyleRelationship(
  relationship: ProjectResourceRelationship,
): relationship is Extract<
  StylesheetRootOccurrence,
  { readonly kind: 'external' }
>['relationship'] {
  return relationship.resource.kind === 'external-style'
}

function getExternalReferenceKey(reference: ExternalStyleAnalysis['reference']): string {
  return JSON.stringify([
    reference.specifier,
    getSourceLocationKey(reference.location),
    getSourceLocationKey(reference.specifierLocation),
    getStyleScopesKey(reference.scopes),
    reference.frameworkId,
  ])
}

function getExternalOccurrenceKey(
  reference: ExternalStyleAnalysis['reference'],
  targetUri: string,
): string {
  return JSON.stringify([getExternalReferenceKey(reference), targetUri])
}

function getRootSourceOffset(root: StylesheetRootOccurrence): number {
  return root.kind === 'embedded'
    ? root.analysis.block.location.range.start.offset
    : root.relationship.resource.reference.location.range.start.offset
}

function getRootOriginKey(root: StylesheetRootOccurrence): string {
  return JSON.stringify([
    root.kind,
    root.kind === 'embedded'
      ? getEmbeddedBlockKey(root.analysis.block)
      : getExternalReferenceKey(root.relationship.resource.reference),
  ])
}

function matchesRootOriginIdentity(
  root: StylesheetRootOccurrence,
  origin: ImportedStyleAnalysis['origin'],
): boolean {
  if (root.kind === 'embedded') {
    return origin.kind === 'embedded' && origin.block === root.analysis.block
  }

  return origin.kind === 'external' && origin.reference === root.analysis?.reference
}

function getImportedOriginKey(origin: ImportedStyleAnalysis['origin']): string {
  return JSON.stringify([
    origin.kind,
    origin.kind === 'embedded'
      ? getEmbeddedBlockKey(origin.block)
      : getExternalReferenceKey(origin.reference),
  ])
}

function getImportReferenceKey(
  reference: ImportedStyleAnalysis['importChain'][number]['reference'],
): string {
  return JSON.stringify([
    reference.specifier,
    getSourceLocationKey(reference.location),
    getSourceLocationKey(reference.specifierLocation),
    reference.placement,
    reference.modifiers,
  ])
}

function getImportCandidateKey(
  importerUri: string,
  depth: number,
  reference: ImportedStyleAnalysis['importChain'][number]['reference'],
): string {
  return JSON.stringify([importerUri, depth, getImportReferenceKey(reference)])
}

function createImportCandidateIndex(
  importedStyles: readonly ImportedStyleAnalysis[],
): ReadonlyMap<string, readonly ImportedStyleAnalysis[]> {
  const candidates = new Map<string, ImportedStyleAnalysis[]>()

  for (const analysis of importedStyles) {
    const occurrence = analysis.importChain.at(-1)

    if (occurrence === undefined || occurrence.targetUri !== analysis.targetUri) {
      continue
    }

    const key = getImportCandidateKey(
      occurrence.importerUri,
      analysis.importChain.length,
      occurrence.reference,
    )

    const existing = candidates.get(key)

    if (existing === undefined) {
      candidates.set(key, [analysis])
    } else {
      existing.push(analysis)
    }
  }

  return candidates
}

function matchesImportChainPrefix(
  chain: ImportedStyleAnalysis['importChain'],
  prefix: ImportedStyleAnalysis['importChain'],
): boolean {
  return prefix.every((occurrence, index) => {
    const candidate = chain[index]

    return (
      candidate !== undefined &&
      candidate.importerUri === occurrence.importerUri &&
      candidate.targetUri === occurrence.targetUri &&
      getImportReferenceKey(candidate.reference) === getImportReferenceKey(occurrence.reference)
    )
  })
}

function appendImportedStyles(
  result: EmbeddedStyleAnalysis['result'],
  importerUri: string,
  importCandidates: ReadonlyMap<string, readonly ImportedStyleAnalysis[]>,
  prefix: ImportedStyleAnalysis['importChain'],
  orderedStyles: OrderedStylesheetOccurrence[],
  consumed: Set<ImportedStyleAnalysis>,
  resolutionRestricted: boolean,
  root: StylesheetRootOccurrence,
  limitations: StylesheetOrderLimitation[],
): boolean {
  if (result.status !== 'complete') {
    limitations.push(
      Object.freeze({
        reason: 'stylesheet-interpretation-incomplete',
        root,
        importChain: Object.freeze([...prefix]),
      }),
    )
  }

  if (result.imports === undefined) {
    limitations.push(
      Object.freeze({
        reason: 'import-discovery-unavailable',
        root,
        importChain: Object.freeze([...prefix]),
      }),
    )
  }

  if (result.status === 'failed' || result.imports === undefined) {
    return false
  }

  let complete = result.status === 'complete'

  const authoredCounts = new Map<string, number>()

  for (const reference of result.imports) {
    const key = getImportReferenceKey(reference)
    authoredCounts.set(key, (authoredCounts.get(key) ?? 0) + 1)
  }

  for (const reference of result.imports) {
    if (resolutionRestricted) {
      complete = false
      limitations.push(
        Object.freeze({
          reason: 'import-resolution-restricted',
          root,
          importChain: Object.freeze([...prefix]),
          reference,
        }),
      )
      continue
    }

    const diagnostic = getStylesheetImportDiagnostic(reference)

    if (diagnostic !== undefined) {
      complete = false
      limitations.push(
        Object.freeze({
          reason: 'import-unsupported',
          root,
          importChain: Object.freeze([...prefix]),
          reference,
          diagnostic: Object.freeze(diagnostic),
        }),
      )
      continue
    }

    const key = getImportCandidateKey(importerUri, prefix.length + 1, reference)

    const candidates = (importCandidates.get(key) ?? []).filter((candidate) =>
      matchesImportChainPrefix(candidate.importChain, prefix),
    )

    const identityCandidates = candidates.filter((candidate) =>
      prefix.every((occurrence, index) => candidate.importChain[index] === occurrence),
    )

    const matching = identityCandidates.length > 0 ? identityCandidates : candidates

    const expectedCount = authoredCounts.get(getImportReferenceKey(reference))

    const imported =
      matching.length === expectedCount
        ? matching.find((candidate) => !consumed.has(candidate))
        : undefined

    if (imported === undefined || imported.result.status === 'failed') {
      complete = false

      if (imported === undefined) {
        limitations.push(
          Object.freeze({
            reason: 'imported-interpretation-unavailable',
            root,
            importChain: Object.freeze([...prefix]),
            reference,
          }),
        )
      } else {
        limitations.push(
          Object.freeze({
            reason: 'imported-interpretation-failed',
            root,
            analysis: imported,
          }),
        )
      }

      continue
    }

    consumed.add(imported)

    const nestedComplete = appendImportedStyles(
      imported.result,
      imported.targetUri,
      importCandidates,
      imported.importChain,
      orderedStyles,
      consumed,
      false,
      root,
      limitations,
    )

    if (!nestedComplete) {
      complete = false
    }

    orderedStyles.push(Object.freeze({ kind: 'imported', analysis: imported }))
  }

  return complete
}

function getEmbeddedBlockKey(block: EmbeddedStyleAnalysis['block']): string {
  return JSON.stringify([
    block.languageId,
    getSourceLocationKey(block.location),
    getStyleScopesKey(block.scopes),
    block.frameworkId,
  ])
}

function hasMatchingOccurrences(
  authored: readonly string[],
  available: readonly string[],
): boolean {
  if (authored.length !== available.length) {
    return false
  }

  const remaining = new Map<string, number>()

  for (const key of available) {
    remaining.set(key, (remaining.get(key) ?? 0) + 1)
  }

  for (const key of authored) {
    const count = remaining.get(key) ?? 0

    if (count === 0) {
      return false
    }

    remaining.set(key, count - 1)
  }

  return true
}
