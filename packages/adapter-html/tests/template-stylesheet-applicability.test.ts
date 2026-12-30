import type { SourceDocument, SourceLocation } from '@deansu/contracts'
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

function readText(content: string, location?: SourceLocation) {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('HTML template stylesheet applicability', () => {
  describe.each([
    {
      kind: 'external',
      markup: '<link rel="stylesheet" href="./card.css">',
    },
    {
      kind: 'embedded',
      markup: '<style>.card {}</style>',
    },
  ])('$kind stylesheets', ({ markup }) => {
    async function getLimitations(content: string) {
      const result = await analyze(content)
      const stylesheet = result.externalStyleReferences?.[0] ?? result.styleBlocks[0]

      expect(stylesheet).toBeDefined()
      expect(stylesheet?.applicability).toBeDefined()

      return stylesheet?.applicability?.limitations ?? []
    }

    it('does not mark ordinary document stylesheets as inert', async () => {
      expect(await getLimitations(markup)).toEqual([])
    })

    it('preserves stylesheets within ordinary template content', async () => {
      const content = `<template id="card">${markup}</template>`
      const limitations = await getLimitations(content)

      expect(limitations).toMatchObject([
        {
          kind: 'inert',
          reason: expect.any(String),
        },
      ])

      expect(readText(content, limitations[0]?.location)).toBe('<template id="card">')
    })

    it('preserves template context through ordinary descendants', async () => {
      const content = `<template><section><div>${markup}</div></section></template>`

      const limitations = await getLimitations(content)

      expect(limitations.map((limitation) => limitation.kind)).toEqual(['inert'])
    })

    it('preserves evidence for nested ordinary templates', async () => {
      const content = `<template id="outer"><template id="inner">${markup}</template></template>`

      const limitations = await getLimitations(content)

      expect(limitations.map((limitation) => limitation.kind)).toEqual(['inert', 'inert'])

      expect(limitations.map((limitation) => readText(content, limitation.location))).toEqual([
        '<template id="outer">',
        '<template id="inner">',
      ])
    })

    it('does not leak template limitations to subsequent stylesheets', async () => {
      const result = await analyze(`<template>${markup}</template>${markup}`)

      const stylesheets = [...(result.externalStyleReferences ?? []), ...result.styleBlocks]

      expect(stylesheets).toHaveLength(2)
      expect(
        stylesheets[0]?.applicability?.limitations.map((limitation) => limitation.kind),
      ).toEqual(['inert'])

      expect(stylesheets[1]?.applicability?.limitations).toEqual([])
    })

    it.each(['open', 'closed', 'OPEN'])(
      'preserves uncertain declarative shadow DOM applicability: %s',
      async (mode) => {
        const content = `<div><template shadowrootmode="${mode}">${markup}</template></div>`

        const limitations = await getLimitations(content)

        expect(limitations).toMatchObject([
          {
            kind: 'unsupported',
            reason: expect.any(String),
          },
        ])

        expect(readText(content, limitations[0]?.location)).toBe(`shadowrootmode="${mode}"`)
      },
    )

    it.each(['', 'invalid', ' open '])(
      'treats invalid shadow root modes as ordinary templates: %s',
      async (mode) => {
        const limitations = await getLimitations(
          `<template shadowrootmode="${mode}">${markup}</template>`,
        )

        expect(limitations.map((limitation) => limitation.kind)).toEqual(['inert'])
      },
    )

    it('preserves ordinary and declarative shadow template ancestry', async () => {
      const limitations = await getLimitations(
        `<template><div><template shadowrootmode="open">${markup}</template></div></template>`,
      )

      expect(limitations.map((limitation) => limitation.kind)).toEqual(['inert', 'unsupported'])
    })
  })

  it('preserves media conditions inside ordinary templates', async () => {
    const result = await analyze('<template><style media="print">.card {}</style></template>')

    const applicability = result.styleBlocks[0]?.applicability

    expect(applicability?.conditions).toMatchObject([
      {
        kind: 'media',
        text: 'print',
        mediaType: 'print',
      },
    ])

    expect(applicability?.limitations.map((limitation) => limitation.kind)).toEqual(['inert'])
  })

  it('preserves simultaneous template and linked stylesheet limitations', async () => {
    const result = await analyze(
      '<template><link rel="alternate stylesheet" href="./card.css" title="Card" media="print" disabled></template>',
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
      'inert',
    ])
  })
})
