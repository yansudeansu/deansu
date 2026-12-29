import type { UiGraphEdge, UiGraphNode, UiGraphTone } from '@deansu/ui'
import type {
  PlaygroundDependencyGraph,
  PlaygroundGraphEdge,
  PlaygroundGraphEdgeKind,
  PlaygroundGraphNode,
  PlaygroundGraphNodeKind,
} from './dependency-graph.js'

export interface PlaygroundGraphPresentation {
  readonly nodes: readonly UiGraphNode[]
  readonly edges: readonly UiGraphEdge[]
}

const nodePresentation = {
  component: {
    description: 'Component declaration',
    tone: 'primary',
    group: 'components',
  },
  'component-reference': {
    description: 'Authored component reference',
    tone: 'information',
    group: 'references',
  },
  'embedded-style': {
    description: 'Embedded stylesheet',
    tone: 'neutral',
    group: 'styles',
  },
  document: {
    description: 'Document',
    tone: 'neutral',
    group: 'documents',
  },
  class: {
    description: 'Class',
    tone: 'primary',
    group: 'symbols',
  },
  'custom-property': {
    description: 'Custom property',
    tone: 'primary',
    group: 'symbols',
  },
  'class-definition': {
    description: 'Class definition',
    tone: 'success',
    group: 'definitions',
  },
  'class-reference': {
    description: 'Class reference',
    tone: 'information',
    group: 'references',
  },
  'custom-property-definition': {
    description: 'Custom property definition',
    tone: 'success',
    group: 'definitions',
  },
  'custom-property-reference': {
    description: 'Custom property reference',
    tone: 'information',
    group: 'references',
  },
  'conflict-candidate': {
    description: 'Potential conflict candidate',
    tone: 'warning',
    group: 'conflicts',
  },
} as const satisfies Record<
  PlaygroundGraphNodeKind,
  {
    readonly description: string
    readonly tone: UiGraphTone
    readonly group: string
  }
>

const edgePresentation = {
  imports: {
    label: 'Imports stylesheet',
    tone: 'information',
  },
  'external-style': {
    label: 'References stylesheet',
    tone: 'information',
  },
  'external-template': {
    label: 'References template',
    tone: 'information',
  },
  contains: {
    label: 'Contains',
    tone: 'neutral',
  },
  defines: {
    label: 'Defines',
    tone: 'success',
  },
  references: {
    label: 'References',
    tone: 'information',
  },
  uses: {
    label: 'Uses',
    tone: 'information',
  },
  'depends-on': {
    label: 'Depends on',
    tone: 'primary',
    dashed: true,
  },
  'potential-conflict': {
    label: 'Potential conflict',
    tone: 'warning',
    directed: false,
    dashed: true,
  },
} as const satisfies Record<PlaygroundGraphEdgeKind, Omit<UiGraphEdge, 'id' | 'source' | 'target'>>

const groupOrder = [
  'documents',
  'components',
  'styles',
  'definitions',
  'references',
  'symbols',
  'conflicts',
] as const

function presentNode(node: PlaygroundGraphNode): UiGraphNode {
  const presentation = nodePresentation[node.kind]

  const base: UiGraphNode = {
    id: node.id,
    label: node.label,
    ...presentation,
  }

  if (node.referenceKind === 'unresolved') {
    return {
      ...base,
      description: 'Unresolved class reference',
      tone: 'warning',
    }
  }

  if (node.referenceKind === 'possible') {
    return {
      ...base,
      description: 'Possible class reference',
    }
  }

  if (node.potentiallyUnresolved) {
    return {
      ...base,
      description: 'Potentially unresolved reference',
      tone: 'warning',
    }
  }

  return base
}

function presentEdge(edge: PlaygroundGraphEdge): UiGraphEdge {
  const base: UiGraphEdge = {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    ...edgePresentation[edge.kind],
  }

  if (edge.potentialCycle) {
    return {
      ...base,
      label: 'Potential cycle',
      tone: 'warning',
      dashed: true,
    }
  }

  return base
}

export function presentPlaygroundDependencyGraph(
  graph: PlaygroundDependencyGraph,
): PlaygroundGraphPresentation {
  const groups = new Map<string, UiGraphNode[]>()

  for (const node of graph.nodes) {
    const presented = presentNode(node)
    const group = nodePresentation[node.kind].group
    const existing = groups.get(group)

    if (existing) {
      existing.push(presented)
    } else {
      groups.set(group, [presented])
    }
  }

  return {
    nodes: groupOrder.flatMap((group) => groups.get(group) ?? []),
    edges: graph.edges.map(presentEdge),
  }
}
