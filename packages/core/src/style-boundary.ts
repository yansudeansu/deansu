import type {
  AnalysisEvidence,
  ClassReferenceRelationship,
  SelectorBoundary,
  SourceLocation,
} from '@deansu/contracts'
import type { ClassIndexView } from './analysis-index-views.js'

/**
 * A potential cross-component styling relationship.
 *
 * Shared class names and boundary syntax do not establish
 * runtime selector matching or component hierarchy.
 */
export interface PotentialBoundaryRelationship extends ClassReferenceRelationship {
  readonly boundary: SelectorBoundary
  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}

function sameLocation(left: SourceLocation, right: SourceLocation): boolean {
  return (
    left.uri === right.uri &&
    left.range.start.offset === right.range.start.offset &&
    left.range.end.offset === right.range.end.offset
  )
}

function containsLocation(outer: SourceLocation, inner: SourceLocation): boolean {
  return (
    outer.uri === inner.uri &&
    outer.range.start.offset <= inner.range.start.offset &&
    outer.range.end.offset >= inner.range.end.offset
  )
}

/**
 * Connects class occurrences inside interpreted styling boundaries
 * with named references authored in other known components.
 */
export function findPotentialBoundaryRelationships(
  index: ClassIndexView,
  boundaries: readonly SelectorBoundary[],
): readonly PotentialBoundaryRelationship[] {
  const relationships: PotentialBoundaryRelationship[] = []

  for (const boundary of boundaries) {
    if (
      boundary.kind === 'host' ||
      boundary.kind === 'host-context' ||
      !boundary.argumentLocation
    ) {
      continue
    }

    const document = index.get(boundary.selectorLocation.uri)

    if (!document) {
      continue
    }

    for (const definition of document.classDefinitions) {
      if (
        !sameLocation(definition.selectorLocation, boundary.selectorLocation) ||
        !containsLocation(boundary.argumentLocation, definition.location)
      ) {
        continue
      }

      for (const reference of index.findReferences(definition.name)) {
        if (!reference.component || sameLocation(reference.component, boundary.owner)) {
          continue
        }

        relationships.push({
          definition,
          reference,
          boundary,
          evidence: {
            kind: 'inferred',
            reason:
              'Class occurrences share a name across known component owners within a potential styling boundary',
            locations: [
              boundary.owner,
              boundary.location,
              definition.location,
              reference.component,
              reference.location,
            ],
          },
        })
      }
    }
  }

  return relationships
}
