import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createHtmlAdapter } from '../src/index.js'

async function analyze(content: string) {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  return createHtmlAdapter({ mode: 'fragment' }).analyze(document)
}

describe('HTML stylesheet applicability', () => {
  describe.each([
    {
      kind: 'external',
      markup: (attributes: string) => `<link rel="stylesheet" href="./card.css" ${attributes}>`,
    },
    {
      kind: 'embedded',
      markup: (attributes: string) => `<style ${attributes}>.card {}</style>`,
    },
  ])('$kind stylesheets', ({ markup }) => {
    async function getApplicability(attributes: string) {
      const result = await analyze(markup(attributes))
      const stylesheet = result.externalStyleReferences?.[0] ?? result.styleBlocks[0]

      expect(stylesheet).toBeDefined()

      return stylesheet?.applicability
    }

    it.each(['', 'media=""', 'media="   "'])(
      'preserves empty applicability evidence: %s',
      async (attributes) => {
        expect(await getApplicability(attributes)).toEqual({
          conditions: [],
          limitations: [],
        })
      },
    )

    it.each([
      ['screen', 'screen'],
      ['PRINT', 'print'],
      ['only screen', 'screen'],
      ['ONLY PRINT', 'print'],
      ['  screen  ', 'screen'],
    ])('classifies an exclusive media type: %s', async (media, mediaType) => {
      const applicability = await getApplicability(`media="${media}"`)

      expect(applicability?.conditions).toMatchObject([
        {
          kind: 'media',
          text: media,
          mediaType,
        },
      ])
      expect(applicability?.limitations).toEqual([])
    })

    it.each([
      'screen, print',
      'not screen',
      '(min-width: 600px)',
      'screen and (min-width: 600px)',
      'all',
      'unknown',
    ])('preserves media conditions conservatively: %s', async (media) => {
      const applicability = await getApplicability(`media="${media}"`)

      expect(applicability?.conditions).toMatchObject([
        {
          kind: 'media',
          text: media,
        },
      ])
      expect(applicability?.conditions[0]).not.toHaveProperty('mediaType')
      expect(applicability?.limitations).toEqual([])
    })

    it('preserves the original media attribute value location', async () => {
      const media = 'screen and (min-width: 600px)'
      const content = markup(`media="${media}"`)
      const result = await analyze(content)
      const stylesheet = result.externalStyleReferences?.[0] ?? result.styleBlocks[0]
      const condition = stylesheet?.applicability?.conditions[0]

      expect(condition?.location.uri).toBe('file:///index.html')
      expect(condition?.location.range.start.offset).toBe(content.indexOf(media))
      expect(condition?.location.range.end.offset).toBe(content.indexOf(media) + media.length)
    })

    it('preserves decoded media values and authored source locations', async () => {
      const authored = 'scr&#101;en'
      const content = markup(`media="${authored}"`)
      const result = await analyze(content)
      const stylesheet = result.externalStyleReferences?.[0] ?? result.styleBlocks[0]
      const condition = stylesheet?.applicability?.conditions[0]

      expect(condition).toMatchObject({
        kind: 'media',
        text: 'screen',
        mediaType: 'screen',
      })

      expect(
        content.slice(condition?.location.range.start.offset, condition?.location.range.end.offset),
      ).toBe(authored)
    })
  })

  describe('external stylesheet limitations', () => {
    it.each(['disabled', 'disabled=""', 'disabled="false"'])(
      'recognizes the disabled boolean attribute: %s',
      async (attribute) => {
        const content = `<link rel="stylesheet" href="./card.css" ${attribute}>`
        const result = await analyze(content)
        const applicability = result.externalStyleReferences?.[0]?.applicability

        expect(applicability?.conditions).toEqual([])
        expect(applicability?.limitations).toMatchObject([
          {
            kind: 'disabled',
            reason: expect.any(String),
          },
        ])

        const location = applicability?.limitations[0]?.location

        expect(location?.uri).toBe('file:///index.html')
        expect(content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(
          attribute,
        )
      },
    )

    it.each(['alternate stylesheet', 'STYLESHEET ALTERNATE'])(
      'recognizes alternate stylesheet relationships: %s',
      async (rel) => {
        const content = `<link rel="${rel}" href="./dark.css" title="Dark">`
        const result = await analyze(content)
        const applicability = result.externalStyleReferences?.[0]?.applicability

        expect(applicability?.conditions).toEqual([])
        expect(applicability?.limitations).toMatchObject([
          {
            kind: 'alternate',
            reason: expect.any(String),
          },
        ])

        const location = applicability?.limitations[0]?.location

        expect(content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(
          `rel="${rel}"`,
        )
      },
    )

    it('preserves simultaneous conditions and limitations', async () => {
      const result = await analyze(
        '<link rel="alternate stylesheet" href="./dark.css" title="Dark" media="print" disabled>',
      )
      const applicability = result.externalStyleReferences?.[0]?.applicability

      expect(applicability?.conditions).toMatchObject([
        {
          kind: 'media',
          text: 'print',
          mediaType: 'print',
        },
      ])

      expect(applicability?.limitations.map((limitation) => limitation.kind).sort()).toEqual([
        'alternate',
        'disabled',
      ])
    })
  })
})
