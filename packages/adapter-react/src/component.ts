import { traverse } from '@babel/types'
import type { Node } from '@babel/types'
import type { File } from '@babel/parser'
import type { ComponentDeclaration, SourceLocation } from '@deansu/contracts'
import { getClassComponentCandidate } from './class-component-candidate.js'
import type { ClassComponentCandidate } from './class-component-candidate.js'
import { getFunctionComponentCandidate } from './component-candidate.js'
import type { FunctionComponentCandidate } from './component-candidate.js'
import { findJSXReturningFunction } from './component-evidence.js'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

interface ComponentDiscoveryResult {
  readonly declarations: readonly ComponentDeclaration[]
  readonly implementations: ReadonlyMap<Node, ComponentDeclaration>
}

export function discoverComponents(ast: File, source: ReactSource): ComponentDiscoveryResult {
  const candidates = new Map<Node, FunctionComponentCandidate | ClassComponentCandidate>()
  const evidence = new Map<Node, SourceLocation[]>()

  traverse(ast, {
    enter(node, ancestors) {
      const candidate =
        getFunctionComponentCandidate(node, ancestors) ??
        getClassComponentCandidate(node, ancestors)

      if (candidate) {
        candidates.set(candidate.implementation, candidate)
      }

      if (node.type !== 'JSXElement' && node.type !== 'JSXFragment') {
        return
      }

      const implementation = findJSXReturningFunction(ancestors)

      if (!implementation || !candidates.has(implementation)) {
        return
      }

      const location = getNodeLocation(node, source)

      if (!location) {
        return
      }

      const locations = evidence.get(implementation)

      if (locations) {
        locations.push(location)
      } else {
        evidence.set(implementation, [location])
      }
    },
  })

  const declarations: ComponentDeclaration[] = []
  const implementations = new Map<Node, ComponentDeclaration>()

  for (const [implementation, candidate] of candidates) {
    const locations = evidence.get(implementation)
    const location = getNodeLocation(candidate.declaration, source)

    if (!locations?.length || !location) {
      continue
    }

    const nameLocation = candidate.name ? getNodeLocation(candidate.name, source) : undefined

    const declaration: ComponentDeclaration = {
      location,
      ...(candidate.name ? { name: candidate.name.name } : {}),
      ...(nameLocation ? { nameLocation } : {}),
      evidence: {
        kind: 'inferred',
        reason:
          implementation.type === 'ClassMethod'
            ? 'Recognizable class component declaration with JSX render return evidence'
            : 'Recognizable function component declaration with JSX return evidence',
        locations,
      },
    }

    declarations.push(declaration)
    implementations.set(implementation, declaration)
  }

  return { declarations, implementations }
}
