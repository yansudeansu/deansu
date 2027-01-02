import type { ModuleImportReference, UnresolvedDynamicImport } from '@deansu/contracts'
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
        | 'unresolved-module-reference'
        | 'ambiguous-module-reference'
        | 'type-specifier-dependent'
        | 'dynamic-dependency'
        | 'incomplete-dynamic-dependency'
      readonly ownerUri: string
      readonly reference: ModuleImportReference
    }
  | {
      readonly reason: 'unresolved-dynamic-import'
      readonly ownerUri: string
      readonly reference: UnresolvedDynamicImport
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

  const dynamicRequests: {
    readonly ownerUri: string
    readonly reference: ModuleImportReference
  }[] = []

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

    if (analysis?.kind === 'framework') {
      for (const reference of analysis.result.unresolvedDynamicImports ?? []) {
        addLimitation({
          reason: 'unresolved-dynamic-import',
          ownerUri,
          reference,
        })
      }
    }

    if (references === undefined) {
      addLimitation({ reason: 'module-discovery-unavailable', ownerUri })
    }

    const incompleteDynamicStylesheets = new Set<ModuleImportReference>()

    for (const limitation of order.limitations) {
      if ('root' in limitation && limitation.root.kind === 'external') {
        const { reference } = limitation.root.relationship.resource

        if (reference.resolutionMode === 'module' && reference.dependencyKind === 'dynamic') {
          incompleteDynamicStylesheets.add(reference)
        }
      }
    }

    for (const reference of incompleteDynamicStylesheets) {
      addLimitation({
        reason: 'incomplete-dynamic-dependency',
        ownerUri,
        reference,
      })
    }

    if (
      order.status !== 'complete' &&
      (order.limitations.length === 0 ||
        order.limitations.some(
          (limitation) =>
            !('root' in limitation) ||
            limitation.root.kind !== 'external' ||
            !incompleteDynamicStylesheets.has(limitation.root.relationship.resource.reference),
        ))
    ) {
      addLimitation({ reason: 'stylesheet-order-incomplete', ownerUri, order })
    }

    for (const reference of references ?? []) {
      if (reference.dependencyKind === 'dynamic') {
        dynamicRequests.push({ ownerUri, reference })
        continue
      }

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

      if (root.analysis.reference.dependencyKind === 'dynamic') {
        const reference = root.analysis.reference

        if (
          ![...incompleteDynamicStylesheets].some(
            (incomplete) => requestKey(ownerUri, incomplete) === requestKey(ownerUri, reference),
          )
        ) {
          addLimitation({
            reason: 'dynamic-dependency',
            ownerUri,
            reference,
          })
        }

        unplaced.push(...group.occurrences)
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
        const { reference } = root.analysis

        if (reference.dependencyKind === 'type-specifier-dependent') {
          addLimitation({ reason: 'type-specifier-dependent', ownerUri, reference })
          unplaced.push(...group.occurrences)
          continue
        }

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

  // Inspect potential dynamic dependencies only after the static
  // traversal has established its independently reachable modules.
  // Never append dynamic-only occurrences to the static sequence.
  // Traversal may include compilation-dependent paths. Only independently
  // retained static paths can make a dynamic request redundant.
  const independentlyRetainedModules = new Set<string>()

  function collectIndependentlyRetainedModules(ownerUri: string): void {
    if (independentlyRetainedModules.has(ownerUri)) {
      return
    }

    independentlyRetainedModules.add(ownerUri)

    const analysis = available.get(ownerUri)
    const references = analysis?.kind === 'framework' ? analysis.result.moduleImports : undefined

    for (const reference of references ?? []) {
      if (
        reference.dependencyKind === 'dynamic' ||
        reference.dependencyKind === 'type-specifier-dependent'
      ) {
        continue
      }

      const matches = relationships.get(requestKey(ownerUri, reference)) ?? []
      const relationship = matches[0]

      if (matches.length === 1 && relationship !== undefined) {
        collectIndependentlyRetainedModules(relationship.targetUri)
      }
    }
  }

  collectIndependentlyRetainedModules(entryUri)

  type DynamicDependencyEvidence = 'stylesheet-free' | 'stylesheet-dependent' | 'incomplete'

  function inspectDynamicDependency(
    ownerUri: string,
    inspected: Set<string>,
  ): DynamicDependencyEvidence {
    if (independentlyRetainedModules.has(ownerUri) || inspected.has(ownerUri)) {
      return 'stylesheet-free'
    }

    inspected.add(ownerUri)

    const analysis = available.get(ownerUri)
    const references = analysis?.kind === 'framework' ? analysis.result.moduleImports : undefined
    const order = getOrder(ownerUri)

    if (
      references === undefined ||
      order.status !== 'complete' ||
      (analysis?.kind === 'framework' &&
        (analysis.result.unresolvedDynamicImports?.length ?? 0) > 0)
    ) {
      return 'incomplete'
    }

    let evidence: DynamicDependencyEvidence =
      order.orderedStyles.length > 0 ? 'stylesheet-dependent' : 'stylesheet-free'

    for (const reference of references) {
      const matches = relationships.get(requestKey(ownerUri, reference)) ?? []
      const relationship = matches[0]

      if (matches.length !== 1 || relationship === undefined) {
        return 'incomplete'
      }

      const dependency = inspectDynamicDependency(relationship.targetUri, inspected)

      if (dependency === 'incomplete') {
        return 'incomplete'
      }

      if (dependency === 'stylesheet-dependent') {
        evidence = dependency
      }
    }

    return evidence
  }

  for (const { ownerUri, reference } of dynamicRequests) {
    const matches = relationships.get(requestKey(ownerUri, reference)) ?? []
    const relationship = matches[0]

    const evidence =
      matches.length !== 1 || relationship === undefined
        ? 'incomplete'
        : inspectDynamicDependency(relationship.targetUri, new Set())

    if (evidence !== 'stylesheet-free') {
      addLimitation({
        reason: evidence === 'incomplete' ? 'incomplete-dynamic-dependency' : 'dynamic-dependency',
        ownerUri,
        reference,
      })
    }
  }

  return Object.freeze({
    entryUri,
    occurrences: Object.freeze(occurrences),
    unplaced: Object.freeze(unplaced),
    limitations: Object.freeze(limitations),
  })
}
