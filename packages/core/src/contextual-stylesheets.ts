import type { EmbeddedStyleBlock, ExternalStyleReference } from '@deansu/contracts'
import type { MarkupContext } from './markup-context.js'
import { getSourceLocationKey } from './style-identity.js'
import { getMarkupContextKey } from './markup-context-identity.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import type { ApplicationEntryId } from './project-applications.js'
import {
  getProjectModuleStylesheetOrder,
  type ProjectModuleStylesheetOrder,
} from './project-module-stylesheet-order.js'
import { createProjectModuleGraph } from './project-module-relationships.js'
import {
  getProjectStylesheetOrder,
  type OrderedStylesheetOccurrence,
  type ProjectStylesheetOrder,
  type ProjectStylesheetOrderSource,
} from './stylesheet-order.js'

export type StylesheetResourceAssociation = 'established' | 'different-component' | 'uncertain'

export type AuthoredStylesheetResource = EmbeddedStyleBlock | ExternalStyleReference

export interface ContextualStylesheetOccurrence {
  readonly key: string
  readonly contextKey: string
  readonly authoredIndex: number
  readonly occurrence: OrderedStylesheetOccurrence
  readonly resource: AuthoredStylesheetResource
  readonly association: StylesheetResourceAssociation

  /** Original owner of a potentially related cross-module stylesheet. */
  readonly relatedModuleUri?: string

  /** Established occurrence position within an explicitly selected profile. */
  readonly moduleSequenceIndex?: number

  /**
   * Static stylesheet inclusion established independently of
   * framework stylesheet insertion order.
   */
  readonly moduleInclusionEstablished?: true
}

/**
 * Restricts contextual analysis to authored dependencies reachable
 * from one explicitly selected application entry.
 *
 * Selection does not establish runtime module evaluation or
 * stylesheet insertion order.
 */
export interface ContextualStylesheetOptions {
  /** Selects one discovered application in the current project snapshot. */
  readonly applicationContextId?: ApplicationEntryId

  /** Compatibility selection for an explicitly supplied document root. */
  readonly applicationEntryUri?: string

  /**
   * Models the supplied author styles under the explicit assumption
   * that supported static module requests are retained and evaluated
   * in their authored dependency sequence.
   */
  readonly moduleStylesheetProfile?: 'retained-static-imports'
}

export interface ContextualStylesheetAssociation {
  readonly applicationContextId?: ApplicationEntryId
  readonly applicationEntryUri?: string
  readonly moduleStylesheetOrder?: ProjectModuleStylesheetOrder
  readonly moduleStylesheetProfile?: ContextualStylesheetOptions['moduleStylesheetProfile']
  readonly context: MarkupContext
  readonly contextKey: string
  readonly order: ProjectStylesheetOrder
  readonly occurrences: readonly ContextualStylesheetOccurrence[]
}

/**
 * Associates authored stylesheet occurrences with markup interpretations.
 *
 * Association is not proof of selector applicability, component scope
 * compatibility or runtime stylesheet insertion order.
 */
export function getAuthoredStylesheetResource(
  occurrence: OrderedStylesheetOccurrence,
): AuthoredStylesheetResource {
  switch (occurrence.kind) {
    case 'embedded':
      return occurrence.analysis.block
    case 'external':
      return occurrence.analysis.reference
    case 'imported': {
      const { origin } = occurrence.analysis

      return origin.kind === 'embedded' ? origin.block : origin.reference
    }
  }
}

export function evaluateStylesheetResourceAssociation(
  context: MarkupContext,
  resource: AuthoredStylesheetResource,
): StylesheetResourceAssociation {
  if (resource.location.uri !== context.ownerUri) {
    return 'uncertain'
  }

  if (context.kind === 'external-template') {
    if (resource.component === undefined) {
      return 'uncertain'
    }

    return getSourceLocationKey(resource.component) ===
      getSourceLocationKey(context.analysis.reference.component)
      ? 'established'
      : 'different-component'
  }

  if (resource.component !== undefined) {
    return 'uncertain'
  }

  return context.analysis.document.languageId === 'html' ? 'established' : 'uncertain'
}

export function collectContextualStylesheets(
  project: ProjectStylesheetOrderSource &
    Pick<ProjectAnalysisResult, 'moduleRelationships' | 'applications'>,
  contexts: readonly MarkupContext[],
  {
    applicationContextId,
    applicationEntryUri: requestedEntryUri,
    moduleStylesheetProfile,
  }: ContextualStylesheetOptions = {},
): readonly ContextualStylesheetAssociation[] {
  const application =
    applicationContextId === undefined
      ? undefined
      : project.applications?.find(({ id }) => id === applicationContextId)

  // A stale or unknown identity must not silently broaden the analysis.
  if (applicationContextId !== undefined && application === undefined) {
    return Object.freeze([])
  }

  const applicationEntryUri = application?.entry.location.uri ?? requestedEntryUri

  const orders = new Map<string, ProjectStylesheetOrder>()
  const associations: ContextualStylesheetAssociation[] = []
  const moduleGraph = createProjectModuleGraph(project.moduleRelationships ?? [])

  function getOrder(ownerUri: string): ProjectStylesheetOrder {
    let order = orders.get(ownerUri)

    if (order === undefined) {
      order = getProjectStylesheetOrder(project, ownerUri)
      orders.set(ownerUri, order)
    }

    return order
  }

  const moduleStylesheetOrder =
    application?.host !== undefined ||
    applicationEntryUri === undefined ||
    project.effectiveDocuments.some(
      ({ document }) => document.uri === applicationEntryUri && document.languageId === 'html',
    )
      ? undefined
      : getProjectModuleStylesheetOrder(project, applicationEntryUri, getOrder)

  const sequenceIndices =
    moduleStylesheetProfile === 'retained-static-imports' &&
    moduleStylesheetOrder !== undefined &&
    moduleStylesheetOrder.limitations.length === 0 &&
    moduleStylesheetOrder.unplaced.length === 0 &&
    moduleStylesheetOrder.occurrences.every(({ occurrence }) => {
      const resource = getAuthoredStylesheetResource(occurrence)

      return (
        resource.component === undefined &&
        resource.scopes.length > 0 &&
        resource.scopes.every(({ kind }) => kind === 'global')
      )
    })
      ? new Map(
          moduleStylesheetOrder.occurrences.map(({ ownerUri, authoredIndex }, index) => [
            JSON.stringify([ownerUri, authoredIndex]),
            index,
          ]),
        )
      : undefined

  const retainedModuleOccurrences =
    moduleStylesheetProfile === 'retained-static-imports' &&
    moduleStylesheetOrder !== undefined &&
    moduleStylesheetOrder.limitations.length > 0 &&
    moduleStylesheetOrder.limitations.every(
      (limitation) =>
        limitation.reason === 'unplaced-stylesheet-root' ||
        limitation.reason === 'dynamic-dependency' ||
        limitation.reason === 'incomplete-dynamic-dependency' ||
        limitation.reason === 'unresolved-dynamic-import' ||
        (limitation.reason === 'type-specifier-dependent' &&
          'resolutionMode' in limitation.reference),
    )
      ? new Set(
          moduleStylesheetOrder.occurrences
            .filter(({ occurrence }) => {
              const resource = getAuthoredStylesheetResource(occurrence)

              return (
                resource.component === undefined &&
                resource.scopes.length > 0 &&
                resource.scopes.every(({ kind }) => kind === 'global')
              )
            })
            .map(({ ownerUri, authoredIndex }) => JSON.stringify([ownerUri, authoredIndex])),
        )
      : undefined

  const applicationUris =
    application !== undefined
      ? new Set(application.reachableDocumentUris)
      : applicationEntryUri === undefined
        ? undefined
        : new Set(moduleGraph.getReachableModuleUris(applicationEntryUri))

  for (const context of contexts) {
    if (applicationUris !== undefined && !applicationUris.has(context.ownerUri)) {
      continue
    }

    const contextKey = getMarkupContextKey(context)
    const order = getOrder(context.ownerUri)

    const occurrences = order.orderedStyles.map(
      (occurrence, authoredIndex): ContextualStylesheetOccurrence =>
        Object.freeze({
          key: JSON.stringify([contextKey, authoredIndex]),
          contextKey,
          authoredIndex,
          occurrence,
          resource: getAuthoredStylesheetResource(occurrence),
          association: evaluateStylesheetResourceAssociation(
            context,
            getAuthoredStylesheetResource(occurrence),
          ),
        }),
    )

    if (
      application?.host !== undefined ||
      context.kind !== 'document' ||
      context.analysis.document.languageId !== 'html'
    ) {
      const relatedUris =
        applicationUris ?? moduleGraph.getPotentiallyRelatedModuleUris(context.ownerUri)

      for (const uri of relatedUris) {
        if (uri === context.ownerUri) {
          continue
        }

        for (const [authoredIndex, occurrence] of getOrder(uri).orderedStyles.entries()) {
          const resource = getAuthoredStylesheetResource(occurrence)

          // Native HTML styles have no explicit framework scope. A selected
          // host supplies potential document association, not proof that
          // framework markup is rendered into that document.
          const isSelectedHostResource =
            application?.host?.location.uri === uri &&
            resource.scopes.length === 0 &&
            resource.component === undefined

          const isGlobalResource =
            resource.scopes.length > 0 && resource.scopes.every(({ kind }) => kind === 'global')

          if (resource.location.uri !== uri || (!isSelectedHostResource && !isGlobalResource)) {
            continue
          }

          occurrences.push(
            Object.freeze({
              key: JSON.stringify([contextKey, uri, authoredIndex]),
              contextKey,
              authoredIndex,
              occurrence,
              resource,
              association: 'uncertain',
              relatedModuleUri: uri,
            }),
          )
        }
      }
    }

    let resolvedOccurrences: readonly ContextualStylesheetOccurrence[] = occurrences
    let appliedProfile: ContextualStylesheetOptions['moduleStylesheetProfile']

    if (sequenceIndices !== undefined) {
      const mapped = occurrences.map((occurrence) => {
        const moduleSequenceIndex = sequenceIndices.get(
          JSON.stringify([occurrence.resource.location.uri, occurrence.authoredIndex]),
        )

        return moduleSequenceIndex === undefined
          ? occurrence
          : Object.freeze({
              ...occurrence,
              association: 'established' as const,
              moduleSequenceIndex,
            })
      })

      if (
        mapped.length === sequenceIndices.size &&
        mapped.every(({ moduleSequenceIndex }) => moduleSequenceIndex !== undefined)
      ) {
        resolvedOccurrences = mapped
        appliedProfile = moduleStylesheetProfile
      }
    }

    if (appliedProfile === undefined && retainedModuleOccurrences !== undefined) {
      resolvedOccurrences = occurrences.map((occurrence) =>
        retainedModuleOccurrences.has(
          JSON.stringify([occurrence.resource.location.uri, occurrence.authoredIndex]),
        )
          ? Object.freeze({
              ...occurrence,
              association: 'established' as const,
              moduleInclusionEstablished: true as const,
            })
          : occurrence,
      )
    }

    associations.push(
      Object.freeze({
        ...(applicationContextId === undefined ? {} : { applicationContextId }),
        ...(applicationEntryUri === undefined ? {} : { applicationEntryUri }),
        ...(moduleStylesheetOrder === undefined ? {} : { moduleStylesheetOrder }),
        ...(appliedProfile === undefined ? {} : { moduleStylesheetProfile: appliedProfile }),
        context,
        contextKey,
        order,
        occurrences: Object.freeze(resolvedOccurrences),
      }),
    )
  }

  return Object.freeze(associations)
}
