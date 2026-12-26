import type { MarkupElement } from '@deansu/contracts'
import { rankPropertyDeclarations } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'

async function inspect(css: string, property = 'color') {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<p id="status" class="status-message">Changes saved.</p>',
    css,
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const { documents, findings } = update.result
  const markup = documents.find((document) => document.kind === 'framework')

  if (markup?.kind !== 'framework') {
    throw new Error('Expected markup')
  }

  const paragraph = markup.result.elements?.[0]

  if (!paragraph) {
    throw new Error('Expected a paragraph')
  }

  const body: MarkupElement = {
    origin: 'implicit',
    tagName: 'body',
    attributes: [],
    children: [paragraph],
  }

  const html: MarkupElement = {
    origin: 'implicit',
    tagName: 'html',
    attributes: [],
    children: [body],
  }

  return rankPropertyDeclarations(findings.styleRules, [html, body, paragraph], property)
}

describe('Playground declaration priority', () => {
  it('ranks direct declarations separately from ancestor colors', async () => {
    const result = await inspect(`
      body {
        color: #141c25 !important;
      }

      .status-message {
        color: hotpink;
      }

      p {
        color: purple;
      }
    `)

    expect(result.leading?.selector.text).toBe('.status-message')
    expect(result.leading?.declaration.value.trim()).toBe('hotpink')

    expect(result.lowerPriority).toHaveLength(1)

    expect(result.lowerPriority[0]).toMatchObject({
      candidate: {
        selector: { text: 'p' },
      },
      reason: 'specificity',
    })
  })

  it('compares importance before specificity', async () => {
    const result = await inspect(`
      p {
        color: purple !important;
      }

      #status {
        color: blue;
      }
    `)

    expect(result.leading?.selector.text).toBe('p')
    expect(result.lowerPriority[0]?.reason).toBe('importance')
  })

  it('breaks ties by source order, including repeated declarations', async () => {
    const result = await inspect(`
      p {
        color: red;
      }

      p {
        color: blue;
        COLOR: green;
      }
    `)

    expect(result.leading?.declaration.value.trim()).toBe('green')

    expect(
      result.lowerPriority.map(({ candidate, reason }) => [
        candidate.declaration.value.trim(),
        reason,
      ]),
    ).toEqual([
      ['blue', 'source-order'],
      ['red', 'source-order'],
    ])
  })

  it('uses the strongest matching selector in each list only once', async () => {
    const result = await inspect(`
      p, .status-message {
        color: red;
      }

      #missing, p {
        color: blue;
      }
    `)

    expect(result.leading?.selector.text).toBe('.status-message')
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.candidate.selector.text).toBe('p')
  })

  it('keeps state, media conditions and unsupported selectors separate', async () => {
    const result = await inspect(`
      p:hover {
        color: blue;
      }

      @media print {
        p {
          color: black;
        }
      }

      p:not(.hidden) {
        color: green;
      }

      p {
        margin: 0;
      }
    `)

    expect(result.leading).toBeUndefined()
    expect(result.lowerPriority).toEqual([])

    expect(result.conditional.map(({ selector }) => selector.text)).toEqual(['p:hover', 'p'])

    expect(result.unsupported.map(({ selector }) => selector.text)).toEqual(['p:not(.hidden)'])
  })

  it('keeps layers, resets and shorthand values out of direct ranking', async () => {
    const result = await inspect(
      `
        @layer base {
          p {
            margin-left: 1px;
          }
        }

        p {
          all: unset;
          margin: 2px;
          margin-left: 3px;
        }
      `,
      'margin-left',
    )

    expect(result.leading?.declaration.value.trim()).toBe('3px')

    expect(result.unsupported.map(({ declaration }) => declaration.property)).toEqual([
      'margin-left',
      'all',
      'margin',
    ])
  })
})
