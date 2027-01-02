import type { ApplicationEntryEvidence, HtmlScriptReference } from '@deansu/contracts'
import type { DocumentAnalysis } from './document-analysis.js'
import {
  createProjectModuleGraph,
  type ProjectModuleRelationship,
} from './project-module-relationships.js'
import type { ResourceSpecifierResolver } from './resource-resolution.js'

/** Identity within an authored project snapshot, not a runtime instance ID. */
export type ApplicationEntryId = string

export interface ProjectHtmlScriptRelationship {
  readonly hostUri: string
  readonly reference: HtmlScriptReference
  readonly status: 'resolved' | 'unresolved'
  readonly targetUri?: string
  readonly reason?: string
}

export interface ProjectApplication {
  readonly id: ApplicationEntryId
  readonly entry: ApplicationEntryEvidence
  readonly host?: ApplicationEntryEvidence
  readonly scriptRelationships: readonly ProjectHtmlScriptRelationship[]
  /** Potential source reachability, not stylesheet inclusion. */
  readonly reachableDocumentUris: readonly string[]
}

export interface ProjectApplicationDiscovery {
  readonly applications: readonly ProjectApplication[]
  readonly htmlScriptRelationships: readonly ProjectHtmlScriptRelationship[]
}

function evidenceIdentity(
  entry: ApplicationEntryEvidence,
  sourceExcerpts: ReadonlyMap<ApplicationEntryEvidence, string>,
): readonly unknown[] {
  return [
    entry.kind,
    entry.frameworkId ?? null,
    entry.location.uri,
    entry.location.range.start.offset,
    entry.location.range.end.offset,
    sourceExcerpts.get(entry),
  ]
}

/**
 * Remaps source URIs after an explicit workspace rename.
 *
 * The returned identity remains a candidate until it is validated against
 * a newly discovered project snapshot. Operation boundaries, authored
 * source excerpts and framework provenance are preserved.
 */
export function remapApplicationEntryId(
  id: ApplicationEntryId,
  renamedUris: ReadonlyMap<string, string>,
): ApplicationEntryId {
  if (renamedUris.size === 0) {
    return id
  }

  function remapEvidence(value: unknown): unknown {
    if (
      !Array.isArray(value) ||
      value.length !== 6 ||
      (value[0] !== 'document' && value[0] !== 'bootstrap') ||
      (value[1] !== null && typeof value[1] !== 'string') ||
      typeof value[2] !== 'string' ||
      typeof value[3] !== 'number' ||
      typeof value[4] !== 'number' ||
      typeof value[5] !== 'string'
    ) {
      throw new Error('Invalid application entry identity.')
    }

    return [value[0], value[1], renamedUris.get(value[2]) ?? value[2], value[3], value[4], value[5]]
  }

  try {
    const value: unknown = JSON.parse(id)

    if (!Array.isArray(value) || value.length !== 2) {
      return id
    }

    return JSON.stringify([
      value[0] === null ? null : remapEvidence(value[0]),
      remapEvidence(value[1]),
    ])
  } catch {
    // Unknown identities remain unknown; never infer a replacement.
    return id
  }
}

function createApplication(
  sourceExcerpts: ReadonlyMap<ApplicationEntryEvidence, string>,
  entry: ApplicationEntryEvidence,
  reachableUris: readonly string[],
  scriptRelationships: readonly ProjectHtmlScriptRelationship[] = [],
  host?: ApplicationEntryEvidence,
): ProjectApplication {
  return Object.freeze({
    id: JSON.stringify([
      host ? evidenceIdentity(host, sourceExcerpts) : null,
      evidenceIdentity(entry, sourceExcerpts),
    ]),
    entry,
    ...(host ? { host } : {}),
    scriptRelationships: Object.freeze([...scriptRelationships]),
    reachableDocumentUris: Object.freeze([...new Set(reachableUris)].toSorted()),
  })
}

const scriptLanguages = new Set(['javascript', 'javascriptreact', 'typescript', 'typescriptreact'])

/**
 * Collects authored application identities from effective document analyses.
 *
 * HTML script URLs resolve exactly within the supplied snapshot. Module
 * reachability reuses the existing source graph. Neither relationship
 * establishes evaluation, stylesheet inclusion or insertion order.
 */
export function discoverProjectApplications(
  documents: readonly DocumentAnalysis[],
  moduleRelationships: readonly ProjectModuleRelationship[],
  resolveSpecifier: ResourceSpecifierResolver,
): ProjectApplicationDiscovery {
  const availableScripts = new Set<string>()
  const entries: ApplicationEntryEvidence[] = []
  const sourceExcerpts = new Map<ApplicationEntryEvidence, string>()
  const relationships: ProjectHtmlScriptRelationship[] = []
  const graph = createProjectModuleGraph(moduleRelationships)

  const supportedHostGraph = createProjectModuleGraph(
    moduleRelationships.filter(
      ({ reference }) =>
        reference.dependencyKind !== 'type-specifier-dependent' &&
        reference.dependencyKind !== 'dynamic',
    ),
  )

  for (const analysis of documents) {
    if (analysis.kind !== 'framework' || analysis.result.status === 'failed') {
      continue
    }

    if (scriptLanguages.has(analysis.document.languageId)) {
      availableScripts.add(analysis.document.uri)
    }

    for (const entry of analysis.result.applicationEntries ?? []) {
      if (entry.evidence.kind === 'source' && entry.location.uri === analysis.document.uri) {
        entries.push(entry)
        sourceExcerpts.set(
          entry,
          analysis.document.content.slice(
            entry.location.range.start.offset,
            entry.location.range.end.offset,
          ),
        )
      }
    }
  }

  for (const analysis of documents) {
    if (
      analysis.kind !== 'framework' ||
      analysis.result.status === 'failed' ||
      analysis.document.languageId !== 'html'
    ) {
      continue
    }

    const hostUri = analysis.document.uri

    for (const reference of analysis.result.htmlScriptReferences ?? []) {
      if (reference.location.uri !== hostUri || reference.specifierLocation.uri !== hostUri) {
        continue
      }

      const specifier = reference.specifier.trim()
      let reason = reference.resolutionLimitation?.reason
      let targetUri: string | undefined

      if (!reason) {
        const resolution = resolveSpecifier(specifier, hostUri, 'relative-url')

        if (resolution.kind === 'resolved' && availableScripts.has(resolution.uri)) {
          targetUri = resolution.uri
        } else {
          reason = 'No supported script document resolves exactly within the project snapshot.'
        }
      }

      relationships.push(
        Object.freeze({
          hostUri,
          reference,
          status: targetUri === undefined ? 'unresolved' : 'resolved',
          ...(targetUri === undefined ? {} : { targetUri }),
          ...(reason === undefined ? {} : { reason }),
        }),
      )
    }
  }

  const applications: ProjectApplication[] = []
  const linkedEntries = new Set<ApplicationEntryEvidence>()
  const bootstraps = entries.filter(({ kind }) => kind === 'bootstrap')

  for (const host of entries.filter(({ kind }) => kind === 'document')) {
    const hostUri = host.location.uri
    const hostRelationships = relationships.filter(
      (relationship) => relationship.hostUri === hostUri,
    )

    const reachable = new Set([hostUri])

    for (const relationship of hostRelationships) {
      if (relationship.targetUri !== undefined) {
        const scriptUris =
          relationship.reference.kind === 'module'
            ? graph.getReachableModuleUris(relationship.targetUri)
            : [relationship.targetUri]

        for (const uri of scriptUris) {
          reachable.add(uri)
        }
      }
    }

    const supportedRelationshipUris = new Map<ProjectHtmlScriptRelationship, ReadonlySet<string>>()

    for (const relationship of hostRelationships) {
      if (relationship.status !== 'resolved' || relationship.targetUri === undefined) {
        continue
      }

      supportedRelationshipUris.set(
        relationship,
        new Set(
          relationship.reference.kind === 'module'
            ? supportedHostGraph.getReachableModuleUris(relationship.targetUri)
            : [relationship.targetUri],
        ),
      )
    }

    const hostedEntries = bootstraps.filter((entry) =>
      [...supportedRelationshipUris.values()].some((uris) => uris.has(entry.location.uri)),
    )

    if (hostedEntries.length === 0) {
      applications.push(createApplication(sourceExcerpts, host, [...reachable], hostRelationships))
      continue
    }

    for (const entry of hostedEntries) {
      linkedEntries.add(entry)

      applications.push(
        createApplication(
          sourceExcerpts,
          entry,
          [...reachable],
          hostRelationships.filter((relationship) =>
            supportedRelationshipUris.get(relationship)?.has(entry.location.uri),
          ),
          host,
        ),
      )
    }
  }

  for (const entry of bootstraps) {
    if (!linkedEntries.has(entry)) {
      applications.push(
        createApplication(sourceExcerpts, entry, graph.getReachableModuleUris(entry.location.uri)),
      )
    }
  }

  return Object.freeze({
    applications: Object.freeze(
      applications.toSorted((left, right) => left.id.localeCompare(right.id)),
    ),
    htmlScriptRelationships: Object.freeze(relationships),
  })
}
