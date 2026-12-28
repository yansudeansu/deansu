import type { StylingAnalysisResult } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { cssAdapter } from '../src/index.js'

async function analyze(content: string): Promise<StylingAnalysisResult> {
  return cssAdapter.analyze({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })
}

function getSpecificities(result: StylingAnalysisResult) {
  return result.rules.map((rule) =>
    rule.selectors.map((selector) => ({
      text: selector.text,
      specificity: selector.specificity,
    })),
  )
}

describe('CSS adapter specificity analysis', () => {
  it('calculates specificity independently for each selector in a list', async () => {
    const result = await analyze('#app, .card, div, :where(#root) { color: red; }')

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(getSpecificities(result)).toEqual([
      [
        { text: '#app', specificity: [1, 0, 0] },
        { text: '.card', specificity: [0, 1, 0] },
        { text: 'div', specificity: [0, 0, 1] },
        { text: ':where(#root)', specificity: [0, 0, 0] },
      ],
    ])
  })

  it('uses the maximum parent specificity for nested selectors', async () => {
    const result = await analyze(`
      #app, .card {
        color: red;

        &:hover {
          color: blue;
        }

        & .icon {
          display: block;

          &::before {
            content: '';
          }
        }

        & > button {
          padding: 1rem;
        }
      }
    `)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(getSpecificities(result)).toEqual([
      [
        { text: '#app', specificity: [1, 0, 0] },
        { text: '.card', specificity: [0, 1, 0] },
      ],
      [{ text: '&:hover', specificity: [1, 1, 0] }],
      [{ text: '& .icon', specificity: [1, 1, 0] }],
      [{ text: '&::before', specificity: [1, 1, 1] }],
      [{ text: '& > button', specificity: [1, 0, 1] }],
    ])
  })

  it('preserves individual specificities for inherited declarations', async () => {
    const result = await analyze(`
      #app, .card {
        color: red;

        @media (min-width: 600px) {
          color: blue;
        }

        padding: 1rem;
      }
    `)

    const selectors = [
      { text: '#app', specificity: [1, 0, 0] },
      { text: '.card', specificity: [0, 1, 0] },
    ]

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(getSpecificities(result)).toEqual([selectors, selectors, selectors])

    expect(result.rules.map((rule) => rule.selectorOrigin)).toEqual([
      'authored',
      'inherited',
      'inherited',
    ])
  })

  it('does not include the scope root selector in specificity', async () => {
    const result = await analyze(`
      @scope (#app) {
        .card {
          color: red;
        }

        & .icon {
          color: blue;
        }

        > button {
          padding: 1rem;
        }

        :scope .label {
          display: block;
        }
      }
    `)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(getSpecificities(result)).toEqual([
      [{ text: '.card', specificity: [0, 1, 0] }],
      [{ text: '& .icon', specificity: [0, 1, 0] }],
      [{ text: '> button', specificity: [0, 0, 1] }],
      [{ text: ':scope .label', specificity: [0, 2, 0] }],
    ])
  })

  it('respects scope boundaries within nested rules', async () => {
    const result = await analyze(`
      #app {
        @scope (.container) {
          & .title {
            color: red;
          }

          & .card {
            color: blue;

            & .icon {
              display: block;
            }
          }
        }
      }
    `)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(getSpecificities(result)).toEqual([
      [{ text: '#app', specificity: [1, 0, 0] }],
      [{ text: '& .title', specificity: [0, 1, 0] }],
      [{ text: '& .card', specificity: [0, 1, 0] }],
      [{ text: '& .icon', specificity: [0, 2, 0] }],
    ])
  })

  it('reports unsupported specificity without discarding valid selectors', async () => {
    const content = ':custom(.card), .valid { color: red; }'
    const result = await analyze(content)

    expect(result.status).toBe('partial')

    expect(getSpecificities(result)).toEqual([
      [
        { text: ':custom(.card)', specificity: undefined },
        { text: '.valid', specificity: [0, 1, 0] },
      ],
    ])

    expect(result.diagnostics).toEqual([
      {
        code: 'css-unsupported-specificity',
        severity: 'warning',
        message: 'Unable to calculate selector specificity',
        source: 'css',
        location: {
          uri: 'file:///styles.css',
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 14, offset: 14 },
          },
        },
      },
    ])
  })

  it('does not invent specificity when a parent selector is unsupported', async () => {
    const result = await analyze(`
      :custom(.card), .valid {
        & .child {
          color: red;
        }
      }
    `)

    expect(result.status).toBe('partial')

    expect(getSpecificities(result)).toEqual([
      [
        { text: ':custom(.card)', specificity: undefined },
        { text: '.valid', specificity: [0, 1, 0] },
      ],
      [{ text: '& .child', specificity: undefined }],
    ])

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'css-unsupported-specificity',
      'css-unsupported-specificity',
    ])
  })

  describe('implicit nesting', () => {
    it.each([
      {
        content: '#app { .icon { color: red; } }',
        text: '.icon',
        specificity: [1, 1, 0],
      },
      {
        content: '#app { > button { color: red; } }',
        text: '> button',
        specificity: [1, 0, 1],
      },
      {
        content: '#app { @scope (.container) { .card { color: red; } } }',
        text: '.card',
        specificity: [0, 1, 0],
      },
    ])('calculates specificity for $content', async ({ content, text, specificity }) => {
      const result = await analyze(content)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(getSpecificities(result)).toEqual([
        [{ text: '#app', specificity: [1, 0, 0] }],
        [{ text, specificity }],
      ])
    })
  })
})
