import type { ModuleImportReference } from '@deansu/contracts'

export interface ProjectModuleDocument {
  readonly uri: string
  readonly imports: readonly ModuleImportReference[]
}

export interface ProjectModuleRelationship {
  readonly importerUri: string
  readonly reference: ModuleImportReference
  readonly targetUri: string
  readonly match: 'exact' | 'unique-extension-candidate'
}

export type ModuleUriResolver = (
  specifier: string,
  importerUri: string,
) => string | undefined | Promise<string | undefined>

const moduleExtensions = [
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.mts',
  '.cts',
  '.vue',
  '.svelte',
] as const

function isLocalSpecifier(specifier: string): boolean {
  return (
    (specifier.startsWith('./') || specifier.startsWith('../')) && !/[\s\\:?#%]/u.test(specifier)
  )
}

/**
 * Collects potential source-level module relationships within a supplied snapshot.
 *
 * URI normalization is delegated to the consumer's resolution policy.
 * Extension candidates are retained only when exactly one supplied
 * module document matches. No resources are acquired.
 *
 * Neither match kind establishes runtime module evaluation.
 */
export async function collectProjectModuleRelationships(
  documents: readonly ProjectModuleDocument[],
  resolveUri: ModuleUriResolver,
): Promise<readonly ProjectModuleRelationship[]> {
  const available = new Set(documents.map(({ uri }) => uri))
  const relationships: ProjectModuleRelationship[] = []

  for (const document of documents) {
    for (const reference of document.imports) {
      if (
        reference.location.uri !== document.uri ||
        reference.specifierLocation.uri !== document.uri ||
        !isLocalSpecifier(reference.specifier)
      ) {
        continue
      }

      const uri = await resolveUri(reference.specifier, document.uri)

      if (uri === undefined) {
        continue
      }

      if (available.has(uri)) {
        relationships.push(
          Object.freeze({
            importerUri: document.uri,
            reference,
            targetUri: uri,
            match: 'exact',
          }),
        )
        continue
      }

      if (moduleExtensions.some((extension) => uri.endsWith(extension))) {
        continue
      }

      const candidates = moduleExtensions
        .map((extension) => `${uri}${extension}`)
        .filter((candidate) => available.has(candidate))

      const targetUri = candidates[0]

      if (candidates.length === 1 && targetUri !== undefined) {
        relationships.push(
          Object.freeze({
            importerUri: document.uri,
            reference,
            targetUri,
            match: 'unique-extension-candidate',
          }),
        )
      }
    }
  }

  return Object.freeze(relationships)
}

function addEdge(graph: Map<string, string[]>, from: string, to: string): void {
  const existing = graph.get(from)

  if (existing === undefined) {
    graph.set(from, [to])
  } else {
    existing.push(to)
  }
}

function collectReachable(
  starts: readonly string[],
  graph: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const visited = new Set<string>()
  const pending = [...starts]

  while (pending.length > 0) {
    const uri = pending.pop()

    if (uri === undefined || visited.has(uri)) {
      continue
    }

    visited.add(uri)
    pending.push(...(graph.get(uri) ?? []))
  }

  return visited
}

export interface ProjectModuleGraph {
  readonly getReachableModuleUris: (entryUri: string) => readonly string[]
  readonly getPotentialEntryUris: (ownerUri: string) => readonly string[]
  readonly getPotentiallyRelatedModuleUris: (ownerUri: string) => readonly string[]
}

/**
 * Indexes existing authored module relationships for reusable graph queries.
 *
 * Reachability describes the supplied source graph, not runtime module
 * evaluation. Potential entry URIs are graph roots, not confirmed
 * application entry points.
 */
export function createProjectModuleGraph(
  relationships: readonly Pick<ProjectModuleRelationship, 'importerUri' | 'targetUri'>[],
): ProjectModuleGraph {
  const imports = new Map<string, string[]>()
  const importers = new Map<string, string[]>()

  for (const { importerUri, targetUri } of relationships) {
    addEdge(imports, importerUri, targetUri)
    addEdge(importers, targetUri, importerUri)
  }

  return Object.freeze({
    getReachableModuleUris(entryUri: string): readonly string[] {
      return Object.freeze([...collectReachable([entryUri], imports)])
    },

    getPotentialEntryUris(ownerUri: string): readonly string[] {
      const ancestors = collectReachable([ownerUri], importers)

      return Object.freeze(
        [...ancestors].filter((uri) => (importers.get(uri)?.length ?? 0) === 0).toSorted(),
      )
    },

    getPotentiallyRelatedModuleUris(ownerUri: string): readonly string[] {
      const ancestors = collectReachable([ownerUri], importers)
      const related = collectReachable([...ancestors], imports)

      return Object.freeze([...related])
    },
  })
}
