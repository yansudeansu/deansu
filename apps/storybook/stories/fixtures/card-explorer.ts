import type { UiFindingCategory } from '@deansu/ui'
import { source } from './card-source.js'

export const cardExplorerCategories: readonly UiFindingCategory[] = [
  {
    id: 'components',
    label: 'Components',
    findings: [
      {
        id: 'card-component',
        label: 'Card',
        summary: '1 consumer',
        monospace: false,
        sections: [
          {
            id: 'source',
            label: 'Source',
            sources: [source(2, '<template>')],
          },
          {
            id: 'consumers',
            label: 'Consumed by',
            count: 1,
            sources: [source(1, '<Card title="Hello world" />')],
          },
          {
            id: 'styling',
            label: 'Styling context',
            sources: [
              source(2, '<style scoped>', {
                context: 'Component-scoped CSS',
              }),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'classes',
    label: 'Classes',
    findings: [
      {
        id: 'card-class',
        label: '.card',
        summary: '3 def., 1 ref.',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            count: 3,
            sources: [
              source(2, '.card', {
                context: 'Component-scoped CSS',
              }),
              source(4, '.card', {
                context: 'Global CSS',
              }),
              source(
                4,
                '.card',
                {
                  context: '@media (min-width: 768px)',
                },
                '@media',
              ),
            ],
          },
          {
            id: 'references',
            label: 'References',
            count: 1,
            sources: [source(2, 'card', {}, '<article')],
          },
        ],
      },
      {
        id: 'card-title',
        label: '.card-title',
        summary: '1 def., 1 ref.',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            count: 1,
            sources: [source(4, '.card-title')],
          },
          {
            id: 'references',
            label: 'References',
            count: 1,
            sources: [source(2, 'card-title')],
          },
        ],
      },
    ],
  },
  {
    id: 'custom-properties',
    label: 'Custom properties',
    findings: [
      {
        id: 'card-spacing',
        label: '--card-spacing',
        summary: '1 def., 1 ref.',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            count: 1,
            sources: [
              source(3, '--card-spacing', {
                excerpt: '--card-spacing: 1rem;',
              }),
            ],
          },
          {
            id: 'references',
            label: 'References',
            count: 1,
            sources: [
              source(4, 'var(--card-spacing)', {
                excerpt: 'padding: var(--card-spacing);',
              }),
            ],
          },
        ],
      },
      {
        id: 'card-color',
        label: '--card-color',
        summary: '0 def., 1 ref.',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            count: 0,
            sources: [],
            description: 'No local definition discovered.',
          },
          {
            id: 'references',
            label: 'References',
            count: 1,
            sources: [
              source(2, 'var(--card-color)', {
                excerpt: 'color: var(--card-color);',
              }),
            ],
          },
        ],
      },
    ],
  },
]
