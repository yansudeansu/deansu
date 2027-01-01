import type { ModuleImportReference } from '@deansu/contracts'
import type { ProjectAnalysisResult } from './project-analysis.js'
import type { ProjectModuleRelationship } from './project-module-relationships.js'
import { getSourceLocationKey } from './style-identity.js'
import {
  getProjectStylesheetOrder,
  type OrderedStylesheetOccurrence,
  type ProjectStylesheetOrder,
  type ProjectStylesheetOrderSource,
} from './stylesheet-order.js'

export interface ProjectModuleStylesheetOccurrence {
  readonly ownerUri: string
  readonly authoredIndex: number
  readonly occurrence: OrderedStylesheetOccurrence
}

type RootOccurrence = Exclude<OrderedStylesheetOccurrence, { kind: 'imported' }>

interface StylesheetGroup {
  readonly root: RootOccurrence
  readonly occurrences: readonly ProjectModuleStylesheetOccurrence[]
}

export type ProjectModuleStylesheetOrderLimitation =
  | {
      readonly reason: 'module-discovery-unavailable' | 'module-cycle' | 'ambiguous-request-order'
      readonly ownerUri: string
    }
  | {
      readonly reason:
        'unresolved-module-reference' | 'ambiguous-module-reference' | 'type-specifier-dependent'
      readonly ownerUri: string
      readonly reference: ModuleImportReference
    }
  | {
      readonly reason: 'stylesheet-order-incomplete'
      readonly ownerUri: string
      readonly order: ProjectStylesheetOrder
    }
  | {
      readonly reason: 'unplaced-stylesheet-root' | 'repeated-stylesheet-request'
      readonly ownerUri: string
      readonly root: RootOccurrence
    }

export interface ProjectModuleStylesheetOrder {
  readonly entryUri: string

  /** Authored traversal of known static stylesheet requests. */
  readonly occurrences: readonly ProjectModuleStylesheetOccurrence[]

  /** Styles requiring separate document or framework insertion semantics. */
  readonly unplaced: readonly ProjectModuleStylesheetOccurrence[]

  readonly limitations: readonly ProjectModuleStylesheetOrderLimitation[]
}

type ProjectModuleStylesheetOrderSource = ProjectStylesheetOrderSource &
  Pick<ProjectAnalysisResult, 'moduleRelationships'>

type ModuleRequest =
  | {
      readonly kind: 'module'
      readonly offset: number
      readonly reference: ModuleImportReference
    }
  | {
      readonly kind: 'stylesheet'
      readonly offset: number
      readonly group: StylesheetGroup
    }

function requestKey(ownerUri: string, reference: ModuleImportReference): string {
  return JSON.stringify([
    ownerUri,
    reference.specifier,
    getSourceLocationKey(reference.location),
    getSourceLocationKey(reference.specifierLocation),
  ])
}

/**
 * Reuses existing CSS import expansion. Every imported occurrence belongs
 * to the root that follows it in the document stylesheet order.
 *
 * Authored indices remain local to the original owner document.
 */
function collectStylesheetGroups(order: ProjectStylesheetOrder): readonly StylesheetGroup[] {
  const groups: StylesheetGroup[] = []
  let pending: ProjectModuleStylesheetOccurrence[] = []

  for (const [authoredIndex, occurrence] of order.orderedStyles.entries()) {
    pending.push(
      Object.freeze({
        ownerUri: order.documentUri,
        authoredIndex,
        occurrence,
      }),
    )

    if (occurrence.kind !== 'imported') {
      groups.push(
        Object.freeze({
          root: occurrence,
          occurrences: Object.freeze(pending),
        }),
      )

      pending = []
    }
  }

  return groups
}

/**
 * Traverses known authored module requests from one application entry.
 *
 * Static stylesheet requests and local module requests retain their
 * interleaved authored ordering. Repeated module visits are suppressed,
 * while distinct authored stylesheet occurrences are preserved.
 *
 * This is a source-level dependency sequence, not a proof of runtime
 * stylesheet inclusion, bundler output or cascade priority.
 */
export function getProjectModuleStylesheetOrder(
  project: ProjectModuleStylesheetOrderSource,
  entryUri: string,
  getOrder: (ownerUri: string) => ProjectStylesheetOrder = (ownerUri) =>
    getProjectStylesheetOrder(project, ownerUri),
): ProjectModuleStylesheetOrder {
  const available = new Map(
    project.effectiveDocuments.map((analysis) => [analysis.document.uri, analysis]),
  )

  const relationships = new Map<string, ProjectModuleRelationship[]>()

  for (const relationship of project.moduleRelationships ?? []) {
    const key = requestKey(relationship.importerUri, relationship.reference)
    const existing = relationships.get(key)

    if (existing === undefined) {
      relationships.set(key, [relationship])
    } else {
      existing.push(relationship)
    }
  }

  const active = new Set<string>()
  const visited = new Set<string>()
  const requestedStylesheets = new Set<string>()
  const occurrences: ProjectModuleStylesheetOccurrence[] = []
  const unplaced: ProjectModuleStylesheetOccurrence[] = []
  const limitations: ProjectModuleStylesheetOrderLimitation[] = []

  function addLimitation(limitation: ProjectModuleStylesheetOrderLimitation): void {
    limitations.push(Object.freeze(limitation))
  }

  function visit(ownerUri: string): void {
    if (active.has(ownerUri)) {
      addLimitation({ reason: 'module-cycle', ownerUri })
      return
    }

    if (visited.has(ownerUri)) {
      return
    }

    active.add(ownerUri)
    visited.add(ownerUri)

    const analysis = available.get(ownerUri)
    const references = analysis?.kind === 'framework' ? analysis.result.moduleImports : undefined
    const order = getOrder(ownerUri)
    const requests: ModuleRequest[] = []

    if (references === undefined) {
      addLimitation({ reason: 'module-discovery-unavailable', ownerUri })
    }

    if (order.status !== 'complete') {
      addLimitation({ reason: 'stylesheet-order-incomplete', ownerUri, order })
    }

    for (const reference of references ?? []) {
      requests.push({
        kind: 'module',
        offset: reference.location.range.start.offset,
        reference,
      })
    }

    for (const group of collectStylesheetGroups(order)) {
      const root = group.root

      if (root.kind !== 'external' || root.analysis.reference.resolutionMode !== 'module') {
        unplaced.push(...group.occurrences)
        addLimitation({ reason: 'unplaced-stylesheet-root', ownerUri, root })
        continue
      }

      requests.push({
        kind: 'stylesheet',
        offset: root.analysis.reference.location.range.start.offset,
        group,
      })
    }

    requests.sort((first, second) => first.offset - second.offset)

    for (const [index, request] of requests.entries()) {
      if (index > 0 && requests[index - 1]?.offset === request.offset) {
        addLimitation({ reason: 'ambiguous-request-order', ownerUri })
      }

      if (request.kind === 'module') {
        const { reference } = request

        if (reference.dependencyKind === 'type-specifier-dependent') {
          addLimitation({ reason: 'type-specifier-dependent', ownerUri, reference })
        }

        const matches = relationships.get(requestKey(ownerUri, reference)) ?? []
        const relationship = matches[0]

        if (matches.length !== 1 || relationship === undefined) {
          addLimitation({
            reason:
              matches.length === 0 ? 'unresolved-module-reference' : 'ambiguous-module-reference',
            ownerUri,
            reference,
          })

          continue
        }

        visit(relationship.targetUri)
        continue
      }

      const { group } = request
      const root = group.root

      if (root.kind === 'external') {
        const targetUri = root.analysis.targetUri

        if (requestedStylesheets.has(targetUri)) {
          addLimitation({ reason: 'repeated-stylesheet-request', ownerUri, root })
        }

        requestedStylesheets.add(targetUri)
      }

      occurrences.push(...group.occurrences)
    }

    active.delete(ownerUri)
  }

  visit(entryUri)

  return Object.freeze({
    entryUri,
    occurrences: Object.freeze(occurrences),
    unplaced: Object.freeze(unplaced),
    limitations: Object.freeze(limitations),
  })
}
