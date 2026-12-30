import type {
  AnalysisDiagnostic,
  DocumentProvider,
  ExternalStyleReference,
  ExternalTemplateReference,
  ResourceResolutionLimitation,
  ResourceResolutionMode,
  StylesheetImport,
  StyleScope,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotDiagnostic } from './analysis-snapshot.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import { detectProjectResourceCycles } from './project-resource-cycles.js'
import { resolveResource, type ResourceSpecifierResolver } from './resource-resolution.js'

export type ProjectResourceReference =
  | {
      readonly kind: 'external-style'
      readonly reference: ExternalStyleReference
    }
  | {
      readonly kind: 'external-template'
      readonly reference: ExternalTemplateReference
    }
  | {
      readonly kind: 'stylesheet-import'
      readonly reference: StylesheetImport
      readonly scopes: readonly StyleScope[]
      readonly resolutionLimitation?: ResourceResolutionLimitation
    }

export type ProjectResourceTarget =
  | {
      readonly kind: 'resolved'
      readonly uri: string
    }
  | {
      readonly kind: 'missing'
      readonly uri?: string
    }
  | {
      readonly kind: 'excluded'
      readonly uri?: string
    }
  | {
      readonly kind: 'unsupported'
    }
  | {
      readonly kind: 'incompatible'
      readonly uri: string
    }
  | {
      readonly kind: 'unsupported-language'
      readonly uri: string
      readonly languageId: string
    }
  | {
      readonly kind: 'unavailable'
      readonly uri: string
    }

export interface ProjectResourceRelationship {
  readonly importerUri: string
  readonly resource: ProjectResourceReference
  readonly target: ProjectResourceTarget
}

/**
 * Returns authored evidence preventing resolution of this resource occurrence.
 *
 * Absence of a limitation does not authorize resource access.
 */
export function getProjectResourceResolutionLimitation(
  resource: ProjectResourceReference,
): ResourceResolutionLimitation | undefined {
  switch (resource.kind) {
    case 'external-style':
      return resource.reference.resolutionLimitation
    case 'stylesheet-import':
      return resource.resolutionLimitation
    case 'external-template':
      return undefined
  }
}

export function getProjectResourceResolutionMode(
  resource: ProjectResourceReference,
): ResourceResolutionMode | undefined {
  return resource.kind === 'external-style' ? resource.reference.resolutionMode : undefined
}

export function collectProjectResourceReferences(
  analysis: DocumentAnalysis,
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
): readonly ProjectResourceReference[] {
  if (analysis.result.status === 'failed') {
    return []
  }

  if (analysis.kind === 'styling') {
    return (analysis.result.imports ?? []).map((reference) => ({
      kind: 'stylesheet-import',
      reference,
      scopes: Object.freeze([{ kind: 'global' } as const]),
    }))
  }

  const references: ProjectResourceReference[] = [
    ...(analysis.result.externalStyleReferences ?? []).map(
      (reference): ProjectResourceReference => ({
        kind: 'external-style',
        reference,
      }),
    ),
    ...(analysis.result.externalTemplateReferences ?? []).map(
      (reference): ProjectResourceReference => ({
        kind: 'external-template',
        reference,
      }),
    ),
  ]

  for (const embedded of embeddedStyles) {
    if (
      embedded.block.location.uri !== analysis.document.uri ||
      embedded.result.status === 'failed'
    ) {
      continue
    }

    for (const reference of embedded.result.imports ?? []) {
      references.push({
        kind: 'stylesheet-import',
        reference,
        scopes: embedded.block.scopes,
        ...(embedded.block.resolutionLimitation !== undefined
          ? { resolutionLimitation: embedded.block.resolutionLimitation }
          : {}),
      })
    }
  }

  return references.sort(
    (left, right) =>
      left.reference.location.range.start.offset - right.reference.location.range.start.offset,
  )
}

/**
 * Collects resolution diagnostics and cycle witnesses from a
 * selected set of resource relationships without resolving them again.
 */
export function collectProjectResourceDiagnostics(
  relationships: readonly ProjectResourceRelationship[],
): readonly AnalysisDiagnostic[] {
  const diagnostics: AnalysisDiagnostic[] = []

  for (const { resource, target } of relationships) {
    if (target.kind !== 'resolved') {
      const limitation = getProjectResourceResolutionLimitation(resource)

      diagnostics.push(
        snapshotDiagnostic({
          code: `core-resource-${target.kind}`,
          severity: 'warning',
          message:
            limitation !== undefined
              ? `Resource unsupported: ${resource.reference.specifier} (${limitation.reason})`
              : target.kind === 'unsupported-language'
                ? `Unsupported stylesheet language (${target.languageId}): ${resource.reference.specifier}`
                : `Resource ${target.kind}: ${resource.reference.specifier}`,
          source: 'core',
          location: limitation?.location ?? resource.reference.location,
        }),
      )
    }
  }

  return Object.freeze([...diagnostics, ...detectProjectResourceCycles(relationships)])
}

/**
 * Discovers and resolves authored resource relationships without
 * collecting diagnostics or traversing the dependency graph.
 */
export function discoverProjectResourceRelationships(
  analyses: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  provider: DocumentProvider,
  resolveSpecifier: ResourceSpecifierResolver,
  registry: AdapterRegistry,
): readonly ProjectResourceRelationship[] {
  const available = new Map(analyses.map((analysis) => [analysis.document.uri, analysis]))

  const relationships: ProjectResourceRelationship[] = []

  function resolveTarget(
    importerUri: string,
    resource: ProjectResourceReference,
  ): ProjectResourceTarget {
    if (getProjectResourceResolutionLimitation(resource) !== undefined) {
      return { kind: 'unsupported' }
    }

    const resolution = resolveResource(
      resource.reference.specifier,
      importerUri,
      provider,
      resolveSpecifier,
      getProjectResourceResolutionMode(resource),
    )

    if (resolution.kind !== 'resolved') {
      return resolution
    }

    const { document } = resolution
    const uri = document.uri
    if (resource.kind === 'external-template') {
      const languageId = resource.reference.languageId

      if (languageId !== undefined && languageId !== document.languageId) {
        return { kind: 'incompatible', uri }
      }

      return { kind: 'resolved', uri }
    }

    const languageId =
      resource.kind === 'stylesheet-import' ? undefined : resource.reference.languageId

    if (languageId !== undefined && languageId !== document.languageId) {
      return { kind: 'incompatible', uri }
    }

    const analysis = available.get(uri)

    if (!analysis) {
      if (!registry.select(document.languageId, 'styling')) {
        return {
          kind: 'unsupported-language',
          uri,
          languageId: document.languageId,
        }
      }

      return { kind: 'unavailable', uri }
    }

    if (analysis.kind !== 'styling') {
      return { kind: 'incompatible', uri }
    }

    if (analysis.result.status === 'failed') {
      return { kind: 'unavailable', uri }
    }

    return { kind: 'resolved', uri }
  }

  for (const analysis of analyses) {
    const importerUri = analysis.document.uri

    for (const resource of collectProjectResourceReferences(analysis, embeddedStyles)) {
      const target = resolveTarget(importerUri, resource)

      relationships.push(
        Object.freeze({
          importerUri,
          resource: Object.freeze(resource),
          target: Object.freeze(target),
        }),
      )
    }
  }

  return Object.freeze(relationships)
}
