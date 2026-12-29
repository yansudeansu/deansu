import type {
  AnalysisEvidence,
  ClassReference,
  CustomPropertyFallback,
  SourceLocation,
  StyleConflictCandidate,
  StyleDeclaration,
  StyleProvenance,
} from '@deansu/contracts'
import type { PlaygroundAnalysisResult } from './analysis.js'
import { formatPlaygroundPath } from './source-presentation.js'

export type PlaygroundGraphNodeKind =
  | 'document'
  | 'component'
  | 'component-reference'
  | 'embedded-style'
  | 'class'
  | 'custom-property'
  | 'class-definition'
  | 'class-reference'
  | 'custom-property-definition'
  | 'custom-property-reference'
  | 'conflict-candidate'

export type PlaygroundGraphEdgeKind =
  | 'contains'
  | 'defines'
  | 'references'
  | 'uses'
  | 'depends-on'
  | 'potential-conflict'
  | 'imports'
  | 'external-style'
  | 'external-template'

type SymbolKind = 'class' | 'custom-property'

type OccurrenceKind =
  | 'class-definition'
  | 'class-reference'
  | 'custom-property-definition'
  | 'custom-property-reference'

export interface PlaygroundGraphNode {
  readonly id: string
  readonly kind: PlaygroundGraphNodeKind
  readonly label: string
  readonly location?: SourceLocation
  readonly referenceKind?: ClassReference['kind']
  readonly provenance?: StyleProvenance
  readonly selectorLocation?: SourceLocation
  readonly componentLocation?: SourceLocation
  readonly potentiallyUnresolved?: boolean
  readonly fallback?: CustomPropertyFallback
}

export interface PlaygroundGraphEdge {
  readonly id: string
  readonly kind: PlaygroundGraphEdgeKind
  readonly source: string
  readonly target: string
  readonly evidence?: AnalysisEvidence
  readonly potentialCycle?: boolean
  readonly overlappingProperties?: readonly string[]
  readonly location?: SourceLocation
}

export interface PlaygroundDependencyGraph {
  readonly nodes: readonly PlaygroundGraphNode[]
  readonly edges: readonly PlaygroundGraphEdge[]
}

function locationKey(location: SourceLocation) {
  return [location.uri, location.range.start.offset, location.range.end.offset] as const
}

function declarationKey(declaration: StyleDeclaration): string {
  return JSON.stringify([...locationKey(declaration.location), declaration.property])
}

function documentId(uri: string): string {
  return JSON.stringify(['document', uri])
}

function symbolId(kind: SymbolKind, name: string): string {
  return JSON.stringify([kind, name])
}

function occurrenceId(kind: OccurrenceKind, name: string, location: SourceLocation): string {
  return JSON.stringify([kind, name, ...locationKey(location)])
}

function conflictCandidateId(candidate: StyleConflictCandidate): string {
  return JSON.stringify([
    'conflict-candidate',
    ...locationKey(candidate.selector.location),
    ...locationKey(candidate.declaration.location),
  ])
}

function edgeId(kind: PlaygroundGraphEdgeKind, source: string, target: string): string {
  return JSON.stringify([kind, source, target])
}

export function buildPlaygroundDependencyGraph(
  result: PlaygroundAnalysisResult,
): PlaygroundDependencyGraph {
  const nodes = new Map<string, PlaygroundGraphNode>()
  const edges = new Map<string, PlaygroundGraphEdge>()

  function addNode(node: PlaygroundGraphNode): void {
    nodes.set(node.id, node)
  }

  function addEdge(
    kind: PlaygroundGraphEdgeKind,
    source: string,
    target: string,
    details: Pick<
      PlaygroundGraphEdge,
      'evidence' | 'location' | 'potentialCycle' | 'overlappingProperties'
    > = {},
  ): void {
    const id = details.location
      ? JSON.stringify([kind, source, target, ...locationKey(details.location)])
      : edgeId(kind, source, target)

    edges.set(id, {
      id,
      kind,
      source,
      target,
      ...details,
    })
  }

  function addOccurrence(
    symbolKind: SymbolKind,
    kind: OccurrenceKind,
    name: string,
    location: SourceLocation,
    details: Pick<
      PlaygroundGraphNode,
      | 'referenceKind'
      | 'provenance'
      | 'selectorLocation'
      | 'componentLocation'
      | 'potentiallyUnresolved'
      | 'fallback'
    > = {},
  ): void {
    const symbol = symbolId(symbolKind, name)
    const occurrence = occurrenceId(kind, name, location)
    const label = symbolKind === 'class' ? `.${name}` : name

    addNode({
      id: symbol,
      kind: symbolKind,
      label,
    })

    addNode({
      id: occurrence,
      kind,
      label,
      location,
      ...details,
    })

    addEdge('contains', documentId(location.uri), occurrence)

    const isDefinition = kind === 'class-definition' || kind === 'custom-property-definition'

    addEdge(isDefinition ? 'defines' : 'references', occurrence, symbol)
  }

  function addConflictCandidate(candidate: StyleConflictCandidate): string {
    const id = conflictCandidateId(candidate)
    const { selector, declaration } = candidate

    addNode({
      id,
      kind: 'conflict-candidate',
      label: `${selector.text} — ${declaration.property}: ${declaration.value.trim()}`,
      location: declaration.location,
    })

    addEdge('contains', documentId(declaration.location.uri), id)

    return id
  }

  for (const document of result.sourceDocuments) {
    const start = { line: 0, column: 0, offset: 0 }

    addNode({
      id: documentId(document.uri),
      kind: 'document',
      label: formatPlaygroundPath(document.uri),
      location: {
        uri: document.uri,
        range: { start, end: start },
      },
    })
  }

  const componentId = (location: SourceLocation): string =>
    JSON.stringify(['component', ...locationKey(location)])

  for (const component of result.findings.components.declarations) {
    const id = componentId(component.location)

    addNode({
      id,
      kind: 'component',
      label: component.name ?? formatPlaygroundPath(component.location.uri),
      location: component.nameLocation ?? component.location,
    })

    addEdge('contains', documentId(component.location.uri), id)
  }

  for (const reference of result.findings.components.references) {
    const id = JSON.stringify([
      'component-reference',
      reference.name,
      ...locationKey(reference.location),
    ])

    addNode({
      id,
      kind: 'component-reference',
      label: reference.name,
      location: reference.nameLocation ?? reference.location,
    })

    addEdge('contains', documentId(reference.location.uri), id)

    if (reference.component && nodes.has(componentId(reference.component))) {
      addEdge('references', componentId(reference.component), id)
    }
  }

  for (const block of result.findings.embeddedStyleBlocks) {
    const id = JSON.stringify(['embedded-style', ...locationKey(block.location)])

    addNode({
      id,
      kind: 'embedded-style',
      label: `Embedded ${block.languageId}`,
      location: block.location,
    })

    addEdge('contains', documentId(block.location.uri), id)

    if (block.component && nodes.has(componentId(block.component))) {
      addEdge('contains', componentId(block.component), id)
    }
  }

  for (const { importerUri, resource, target } of result.resourceRelationships) {
    if (target.kind !== 'resolved') {
      continue
    }

    const source = documentId(importerUri)
    const destination = documentId(target.uri)

    if (!nodes.has(source) || !nodes.has(destination)) {
      continue
    }

    addEdge(
      resource.kind === 'stylesheet-import' ? 'imports' : resource.kind,
      source,
      destination,
      { location: resource.reference.location },
    )
  }

  for (const definition of result.findings.classes.definitions) {
    addOccurrence('class', 'class-definition', definition.name, definition.location, {
      provenance: definition.provenance,
      selectorLocation: definition.selectorLocation,
    })
  }

  for (const reference of result.findings.classes.references) {
    if (reference.kind === 'unresolved') {
      const id = JSON.stringify([
        'class-reference',
        'unresolved',
        reference.expression,
        ...locationKey(reference.location),
      ])

      addNode({
        id,
        kind: 'class-reference',
        label: reference.expression,
        location: reference.location,
        referenceKind: reference.kind,
        ...(reference.component !== undefined ? { componentLocation: reference.component } : {}),
      })

      addEdge('contains', documentId(reference.location.uri), id)

      continue
    }

    addOccurrence('class', 'class-reference', reference.name, reference.location, {
      referenceKind: reference.kind,
      ...(reference.component !== undefined ? { componentLocation: reference.component } : {}),
    })
  }

  const customProperties = result.findings.customProperties

  const unresolvedReferences = new Set(
    customProperties.potentiallyUnresolvedReferences.map((reference) =>
      occurrenceId('custom-property-reference', reference.name, reference.location),
    ),
  )

  const cycleEdges = new Set(
    customProperties.potentialCycles.flatMap((cycle) =>
      cycle.dependencies.map(({ reference, definition }) =>
        edgeId(
          'depends-on',
          occurrenceId('custom-property-reference', reference.name, reference.location),
          occurrenceId('custom-property-definition', definition.name, definition.location),
        ),
      ),
    ),
  )

  const definitionsByDeclaration = new Map<string, string[]>()

  for (const definition of customProperties.definitions) {
    const key = declarationKey(definition.declaration)
    const id = occurrenceId('custom-property-definition', definition.name, definition.location)

    const existing = definitionsByDeclaration.get(key)

    if (existing) {
      existing.push(id)
    } else {
      definitionsByDeclaration.set(key, [id])
    }

    addOccurrence(
      'custom-property',
      'custom-property-definition',
      definition.name,
      definition.location,
    )
  }

  for (const reference of customProperties.references) {
    const id = occurrenceId('custom-property-reference', reference.name, reference.location)

    addOccurrence(
      'custom-property',
      'custom-property-reference',
      reference.name,
      reference.location,
      {
        potentiallyUnresolved: unresolvedReferences.has(id),
        ...(reference.fallback !== undefined ? { fallback: reference.fallback } : {}),
      },
    )
  }

  for (const reference of customProperties.references) {
    const target = occurrenceId('custom-property-reference', reference.name, reference.location)

    const definitions = definitionsByDeclaration.get(declarationKey(reference.declaration)) ?? []

    for (const source of definitions) {
      addEdge('uses', source, target)
    }
  }

  for (const { reference, definition, evidence } of customProperties.dependencies) {
    const source = occurrenceId('custom-property-reference', reference.name, reference.location)

    const target = occurrenceId('custom-property-definition', definition.name, definition.location)

    addEdge('depends-on', source, target, {
      evidence,
      potentialCycle: cycleEdges.has(edgeId('depends-on', source, target)),
    })
  }

  for (const conflict of result.findings.potentialStyleConflicts) {
    const source = addConflictCandidate(conflict.first)
    const target = addConflictCandidate(conflict.second)

    addEdge('potential-conflict', source, target, {
      evidence: conflict.evidence,
      overlappingProperties: conflict.overlappingProperties,
    })
  }

  for (const node of nodes.values()) {
    if (node.componentLocation) {
      const owner = componentId(node.componentLocation)

      if (nodes.has(owner)) {
        addEdge('contains', owner, node.id)
      }
    }
  }

  return {
    nodes: [...nodes.values()],
    edges: [...edges.values()].filter((edge) => nodes.has(edge.source) && nodes.has(edge.target)),
  }
}
