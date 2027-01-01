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

const cascadeReferences = [
  {
    id: 'mdn.css-cascade',
    label: 'MDN — CSS cascade',
    topic: 'CSS cascade',
    providerLabel: 'MDN',
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Introduction',
  },
  {
    id: 'w3c.css-cascade',
    label: 'W3C — CSS cascade',
    topic: 'CSS cascade',
    providerLabel: 'W3C',
    url: 'https://www.w3.org/TR/css-cascade-5/',
  },
] as const

const specificityReference = {
  id: 'mdn.css-specificity',
  label: 'MDN — CSS specificity',
  topic: 'CSS specificity',
  providerLabel: 'MDN',
  url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Specificity',
}

const mediaReference = {
  id: 'mdn.css-media-queries',
  label: 'MDN — CSS media queries',
  topic: 'CSS media queries',
  providerLabel: 'MDN',
  url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries',
}

export const cardCascadeTargetsWithReferences: readonly UiCascadeInspectorTarget[] =
  cardCascadeTargets.map((target) => ({
    ...target,
    properties: target.properties.map((property) => ({
      ...property,
      references: [
        ...cascadeReferences,
        property.name === 'background-color' ? mediaReference : specificityReference,
      ],
    })),
  }))

const spacingFile = exampleFiles.find((file) => /--card-spacing\s*:/.test(file.content))

const spacingDeclaration = spacingFile?.content.match(/--card-spacing\s*:\s*([^;]+);/)

const spacingValue = spacingDeclaration?.[1]?.trim()

if (!spacingFile || !spacingDeclaration || spacingValue === undefined) {
  throw new Error('Expected existing card spacing token fixture')
}

export const cardCascadeTargetsWithSubstitution: readonly UiCascadeInspectorTarget[] =
  cardCascadeTargets.map((target) => ({
    ...target,
    properties: target.properties.map((property) =>
      target.id === 'card' && property.name === 'padding'
        ? {
            ...property,
            explanation: 'The card padding uses the inherited spacing token.',
            status: 'Established priority',
            details: [],
            valueResolution: {
              value: spacingValue,
              origins: [
                {
                  id: 'card-spacing',
                  name: '--card-spacing',
                  label: 'Inherited definition',
                  value: spacingValue,
                  source: source(spacingFile.id, spacingDeclaration[0]),
                },
              ],
            },
            declarations: property.declarations.map((declaration, index) => ({
              ...declaration,
              kind: index === 0 ? 'leading' : 'lower',
              reason: index === 0 ? 'Highest priority' : 'Lower specificity',
            })),
          }
        : property,
    ),
  }))
