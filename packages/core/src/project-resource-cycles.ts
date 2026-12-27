import type { AnalysisDiagnostic } from '@deansu/contracts'
import { snapshotDiagnostic } from './analysis-snapshot.js'
import type { ProjectResourceRelationship } from './project-resources.js'

interface ResourceEdge {
  readonly targetUri: string
  readonly relationship: ProjectResourceRelationship
}

interface TraversalFrame {
  readonly uri: string
  readonly edges: readonly ResourceEdge[]
  readonly incoming?: ResourceEdge
  nextEdge: number
}

/**
 * Reports cycle witnesses in the authored resource dependency graph.
 *
 * A witness does not establish that the dependency cycle occurs at runtime.
 * Traversal visits each document once without expanding resource occurrences.
 */
export function detectProjectResourceCycles(
  relationships: readonly ProjectResourceRelationship[],
): readonly AnalysisDiagnostic[] {
  const adjacency = new Map<string, ResourceEdge[]>()

  for (const relationship of relationships) {
    if (relationship.target.kind !== 'resolved') {
      continue
    }

    const edge: ResourceEdge = {
      targetUri: relationship.target.uri,
      relationship,
    }

    const edges = adjacency.get(relationship.importerUri)

    if (edges) {
      edges.push(edge)
    } else {
      adjacency.set(relationship.importerUri, [edge])
    }
  }

  const diagnostics: AnalysisDiagnostic[] = []
  const completed = new Set<string>()
  const active = new Map<string, number>()
  const stack: TraversalFrame[] = []

  function enter(uri: string, incoming?: ResourceEdge): void {
    active.set(uri, stack.length)

    stack.push({
      uri,
      edges: adjacency.get(uri) ?? [],
      nextEdge: 0,
      ...(incoming ? { incoming } : {}),
    })
  }

  for (const uri of adjacency.keys()) {
    if (completed.has(uri)) {
      continue
    }

    enter(uri)

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]

      if (!frame) {
        break
      }

      const edge = frame.edges[frame.nextEdge]

      if (!edge) {
        stack.pop()
        active.delete(frame.uri)
        completed.add(frame.uri)
        continue
      }

      frame.nextEdge += 1

      const cycleStart = active.get(edge.targetUri)

      if (cycleStart !== undefined) {
        const cycle = stack.slice(cycleStart)

        const relatedLocations = cycle.flatMap(({ incoming }, index) =>
          index > 0 && incoming ? [incoming.relationship.resource.reference.location] : [],
        )

        diagnostics.push(
          snapshotDiagnostic({
            code: 'core-resource-cycle',
            severity: 'warning',
            message: `Potential resource cycle: ${[
              ...cycle.map(({ uri }) => uri),
              edge.targetUri,
            ].join(' → ')}`,
            source: 'core',
            location: edge.relationship.resource.reference.location,
            ...(relatedLocations.length > 0 ? { relatedLocations } : {}),
          }),
        )

        continue
      }

      if (!completed.has(edge.targetUri)) {
        enter(edge.targetUri, edge)
      }
    }
  }

  return Object.freeze(diagnostics)
}
