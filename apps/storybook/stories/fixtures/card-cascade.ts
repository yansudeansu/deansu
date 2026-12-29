import type { UiCascadeInspectorTarget, UiCascadeSource } from '@deansu/ui'
import { exampleFiles } from './card-workspace.js'

function source(id: number, text: string): UiCascadeSource {
  const file = exampleFiles.find((item) => item.id === id)

  if (!file) {
    throw new Error(`Unknown fixture file: ${id}`)
  }

  const start = file.content.indexOf(text)

  if (start < 0) {
    throw new Error(`Unknown fixture source: ${text}`)
  }

  const lines = file.content.slice(0, start).split('\n')
  const line = lines.length
  const column = (lines.at(-1)?.length ?? 0) + 1
  const folder = id <= 2 ? 'src' : 'styles'

  return {
    documentUri: `playground:///${folder}/${file.label}`,
    label: `${file.label}:${line}:${column}`,
    start,
    end: start + text.length,
  }
}

const uncertainty =
  'Declaration applicability, cascade priority or inheritance could not be established.'

export const cardCascadeTargets: readonly UiCascadeInspectorTarget[] = [
  {
    id: 'card',
    label: 'article.card',
    source: source(2, '<article'),
    properties: [
      {
        name: 'padding',
        explanation: uncertainty,
        declarations: [
          {
            id: 'padding-leading',
            selector: '.card',
            property: 'padding',
            value: 'var(--card-spacing)',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(4, 'padding: var(--card-spacing)'),
          },
          {
            id: 'padding-lower',
            selector: 'article',
            property: 'padding',
            value: '0',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,0,1',
            source: source(4, 'padding: 0'),
          },
        ],
      },
      {
        name: 'background-color',
        explanation: uncertainty,
        declarations: [
          {
            id: 'background-base',
            selector: '.card',
            property: 'background-color',
            value: 'white',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(4, 'background-color: white'),
          },
          {
            id: 'background-conditional',
            selector: '.card',
            property: 'background-color',
            value: '#f5f5f5',
            reason: 'Conditional',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(4, 'background-color: #f5f5f5'),
          },
        ],
      },
      {
        name: 'color',
        explanation: uncertainty,
        declarations: [
          {
            id: 'color-scoped',
            selector: '.card',
            property: 'color',
            value: 'var(--card-color)',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(2, 'color: var(--card-color)'),
          },
          {
            id: 'color-global',
            selector: '.card',
            property: 'color',
            value: '#222',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(4, 'color: #222'),
          },
        ],
      },
    ],
  },
  {
    id: 'title',
    parentId: 'card',
    label: 'h2.card-title',
    source: source(2, '<h2'),
    properties: [
      {
        name: 'font-weight',
        explanation: uncertainty,
        declarations: [
          {
            id: 'title-weight',
            selector: '.card-title',
            property: 'font-weight',
            value: '600',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
            specificity: '0,1,0',
            source: source(4, 'font-weight: 600'),
          },
        ],
      },
    ],
  },
]
