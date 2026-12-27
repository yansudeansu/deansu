import type {
  CustomPropertyDefinition,
  CustomPropertyDependency,
  CustomPropertyReference,
} from '@deansu/contracts'
import type { CustomPropertyIndexView } from './analysis-index-views.js'
import { getContextualDeclarationKey, getSourceLocationKey } from './style-identity.js'

/**
 * A cycle witnessed within the potential dependency graph.
 *
 * The presence of a cycle does not establish that its definitions are
 * simultaneously applicable.
 */
export interface PotentialCustomPropertyCycle {
  readonly definitions: readonly CustomPropertyDefinition[]
  readonly dependencies: readonly CustomPropertyDependency[]
}

export interface CustomPropertyDependencyAnalysis {
  readonly dependencies: readonly CustomPropertyDependency[]
  readonly potentiallyUnresolvedReferences: readonly CustomPropertyReference[]
  readonly potentialCycles: readonly PotentialCustomPropertyCycle[]
}

export interface CustomPropertyDependencyTrace extends CustomPropertyDependencyAnalysis {
  readonly reference: CustomPropertyReference
}

type TraceTask =
  | {
      readonly kind: 'reference'
      readonly reference: CustomPropertyReference
    }
  | {
      readonly kind: 'dependency'
      readonly dependency: CustomPropertyDependency
    }
  | {
      readonly kind: 'leave'
      readonly key: string
    }

function getReferenceKey(reference: CustomPropertyReference): string {
  return JSON.stringify([
    getContextualDeclarationKey(reference.declaration, reference.context.scopes),
    getSourceLocationKey(reference.functionLocation),
    reference.name,
  ])
}

function analyzeReferences(
  index: CustomPropertyIndexView,
  references: readonly CustomPropertyReference[],
): CustomPropertyDependencyAnalysis {
  const dependencies = new Map<string, CustomPropertyDependency>()
  const unresolved = new Map<string, CustomPropertyReference>()
  const cycles: PotentialCustomPropertyCycle[] = []

  const visited = new Set<string>()
  const active = new Map<string, number>()
  const path: CustomPropertyDependency[] = []

  const tasks: TraceTask[] = references.toReversed().map((reference) => ({
    kind: 'reference',
    reference,
  }))

  while (true) {
    const task = tasks.pop()

    if (!task) {
      break
    }

    switch (task.kind) {
      case 'reference': {
        const matches = index.findDependenciesForReference(task.reference)

        if (matches.length === 0) {
          unresolved.set(getReferenceKey(task.reference), task.reference)
        }

        matches.toReversed().forEach((dependency) => {
          tasks.push({ kind: 'dependency', dependency })
        })

        break
      }

      case 'dependency': {
        const { dependency } = task
        const key = getContextualDeclarationKey(
          dependency.definition.declaration,
          dependency.definition.context.scopes,
        )

        const dependencyKey = JSON.stringify([getReferenceKey(dependency.reference), key])

        if (!dependencies.has(dependencyKey)) {
          dependencies.set(dependencyKey, dependency)
        }

        const activePosition = active.get(key)

        if (activePosition !== undefined) {
          cycles.push({
            definitions: path.slice(activePosition).map((entry) => entry.definition),
            dependencies: [...path.slice(activePosition + 1), dependency],
          })

          break
        }

        if (visited.has(key)) {
          break
        }

        visited.add(key)
        active.set(key, path.length)
        path.push(dependency)

        tasks.push({ kind: 'leave', key })

        index
          .findReferencesInDefinition(dependency.definition)
          .toReversed()
          .forEach((reference) => {
            tasks.push({ kind: 'reference', reference })
          })

        break
      }

      case 'leave':
        active.delete(task.key)
        path.pop()
        break
    }
  }

  return {
    dependencies: [...dependencies.values()],
    potentiallyUnresolvedReferences: [...unresolved.values()],
    potentialCycles: cycles,
  }
}

function findFallbackReferences(
  index: CustomPropertyIndexView,
  reference: CustomPropertyReference,
): readonly CustomPropertyReference[] {
  const fallback = reference.fallback?.location

  if (!fallback) {
    return []
  }

  return index
    .findReferencesInDeclaration(reference.declaration, reference.context.scopes)
    .filter((candidate) => {
      const { uri, range } = candidate.functionLocation

      return (
        uri === fallback.uri &&
        range.start.offset >= fallback.range.start.offset &&
        range.end.offset <= fallback.range.end.offset
      )
    })
}

/**
 * Traces potential dependencies reachable from a custom property reference
 * and its nested fallback references.
 */
export function traceCustomPropertyDependencies(
  index: CustomPropertyIndexView,
  reference: CustomPropertyReference,
): CustomPropertyDependencyTrace {
  return {
    reference,
    ...analyzeReferences(index, [reference, ...findFallbackReferences(index, reference)]),
  }
}

/**
 * Analyzes potential dependencies and cycle witnesses across indexed documents.
 */
export function analyzeCustomPropertyDependencies(
  index: CustomPropertyIndexView,
): CustomPropertyDependencyAnalysis {
  return analyzeReferences(
    index,
    index.list().flatMap((document) => document.references),
  )
}
