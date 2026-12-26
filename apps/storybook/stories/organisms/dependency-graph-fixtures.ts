import type { UiGraphEdge, UiGraphNode } from '@deansu/ui'

export const dependencyGraphNodes: readonly UiGraphNode[] = [
  {
    id: 'stylesheet',
    label: 'index.css',
    description: 'Stylesheet',
    group: 'documents',
    tone: 'neutral',
  },
  {
    id: 'markup',
    label: 'index.html',
    description: 'Markup document',
    group: 'documents',
    tone: 'neutral',
  },
  {
    id: 'class-definition',
    label: '.button',
    description: 'Class definition',
    group: 'occurrences',
    tone: 'success',
  },
  {
    id: 'property-definition',
    label: '--accent',
    description: 'Property definition',
    group: 'occurrences',
    tone: 'success',
  },
  {
    id: 'property-reference',
    label: '--accent',
    description: 'Property reference',
    group: 'occurrences',
    tone: 'information',
  },
  {
    id: 'class-reference',
    label: '.button',
    description: 'Class reference',
    group: 'occurrences',
    tone: 'information',
  },
  {
    id: 'class-symbol',
    label: '.button',
    description: 'Class',
    group: 'symbols',
    tone: 'primary',
  },
  {
    id: 'property-symbol',
    label: '--accent',
    description: 'Custom property',
    group: 'symbols',
    tone: 'primary',
  },
]

export const dependencyGraphEdges: readonly UiGraphEdge[] = [
  {
    id: 'contains-class-definition',
    source: 'stylesheet',
    target: 'class-definition',
    label: 'Contains',
  },
  {
    id: 'contains-property-definition',
    source: 'stylesheet',
    target: 'property-definition',
    label: 'Contains',
  },
  {
    id: 'contains-property-reference',
    source: 'stylesheet',
    target: 'property-reference',
    label: 'Contains',
  },
  {
    id: 'contains-class-reference',
    source: 'markup',
    target: 'class-reference',
    label: 'Contains',
  },
  {
    id: 'defines-class',
    source: 'class-definition',
    target: 'class-symbol',
    label: 'Defines',
    tone: 'success',
  },
  {
    id: 'references-class',
    source: 'class-reference',
    target: 'class-symbol',
    label: 'References',
    tone: 'information',
  },
  {
    id: 'defines-property',
    source: 'property-definition',
    target: 'property-symbol',
    label: 'Defines',
    tone: 'success',
  },
  {
    id: 'references-property',
    source: 'property-reference',
    target: 'property-symbol',
    label: 'References',
    tone: 'information',
  },
  {
    id: 'property-dependency',
    source: 'property-reference',
    target: 'property-definition',
    label: 'Depends on',
    tone: 'information',
    dashed: true,
  },
]

export const conflictGraphNodes: readonly UiGraphNode[] = [
  ...dependencyGraphNodes,
  {
    id: 'first-candidate',
    label: '.button',
    description: 'color: red',
    group: 'candidates',
    tone: 'warning',
  },
  {
    id: 'second-candidate',
    label: '.button',
    description: 'color: blue',
    group: 'candidates',
    tone: 'warning',
  },
]

export const conflictGraphEdges: readonly UiGraphEdge[] = [
  ...dependencyGraphEdges,
  {
    id: 'contains-first-candidate',
    source: 'stylesheet',
    target: 'first-candidate',
    label: 'Contains',
  },
  {
    id: 'contains-second-candidate',
    source: 'stylesheet',
    target: 'second-candidate',
    label: 'Contains',
  },
  {
    id: 'potential-conflict',
    source: 'first-candidate',
    target: 'second-candidate',
    label: 'Potential conflict',
    tone: 'warning',
    directed: false,
    dashed: true,
  },
]

export const largeGraphNodes: readonly UiGraphNode[] = Array.from({ length: 1500 }, (_, index) => ({
  id: `node-${index}`,
  label: `Node ${index}`,
  description: 'Custom property',
  tone: 'primary',
}))

export const largeGraphEdges: readonly UiGraphEdge[] = Array.from({ length: 1499 }, (_, index) => ({
  id: `edge-${index}`,
  source: `node-${index}`,
  target: `node-${index + 1}`,
  label: 'Depends on',
  tone: 'information',
  dashed: true,
}))
