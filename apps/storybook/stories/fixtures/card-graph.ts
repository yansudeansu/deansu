import type { UiFindingSource, UiGraphNode, UiGraphEdge } from '@deansu/ui'
import { source } from './card-source.js'

export const graphNodeSources: Readonly<Record<string, readonly UiFindingSource[]>> = {
  app: [source(1, '<template>')],
  card: [source(2, '<template>')],
  global: [source(4, '@import')],
  tokens: [source(3, ':root')],
  class: [
    source(2, '.card', { context: 'Component-scoped CSS' }),
    source(4, '.card', { context: 'Global CSS' }),
    source(4, '.card', { context: '@media (min-width: 768px)' }, '@media'),
  ],
}

export const graphRelationshipSources: Readonly<Record<string, readonly UiFindingSource[]>> = {
  '1': [source(1, "import Card from './Card.vue'")],
  '2': [source(1, "import '../styles/global.css'")],
  '3': [source(4, "@import './tokens.css';")],
  '4': [source(2, 'card', {}, '<article')],
  '5': [source(4, '.card'), source(4, '.card', { context: '@media (min-width: 768px)' }, '@media')],
  '6': [source(2, '.card', { context: 'Component-scoped CSS' })],
}

export const graphNodes: readonly UiGraphNode[] = [
  { id: 'app', label: 'App.vue' },
  { id: 'card', label: 'Card.vue', tone: 'primary' },
  { id: 'global', label: 'global.css' },
  { id: 'tokens', label: 'tokens.css' },
  { id: 'class', label: '.card', tone: 'success' },
]

export const graphEdges: readonly UiGraphEdge[] = [
  { id: '1', source: 'app', target: 'card', label: 'imports', directed: true },
  { id: '2', source: 'app', target: 'global', label: 'imports', directed: true },
  { id: '3', source: 'global', target: 'tokens', label: 'imports', directed: true },
  { id: '4', source: 'card', target: 'class', label: 'references', directed: true },
  { id: '5', source: 'global', target: 'class', label: 'defines', directed: true },
  { id: '6', source: 'card', target: 'class', label: 'defines', directed: true },
]
