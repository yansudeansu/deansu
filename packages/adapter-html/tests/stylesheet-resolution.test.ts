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

describe('HTML stylesheet resolution limitations', () => {
  it.each(['./card.css', '../styles/global.css', 'styles/card.css'])(
    'delegates relative stylesheet resolution: %s',
    async (href) => {
      const result = await analyze(`<link rel="stylesheet" href="${href}">`)

      expect(result.externalStyleReferences).toHaveLength(1)

      const reference = result.externalStyleReferences?.[0]

      expect(reference?.specifier).toBe(href)
      expect(reference).not.toHaveProperty('resolutionLimitation')
    },
  )

  it.each([
    'https://example.com/card.css',
    'http://example.com/card.css',
    'HTTPS://example.com/card.css',
    '//example.com/card.css',
    'file:///styles/card.css',
    'data:text/css,.card{}',
    'blob:https://example.com/resource',
    '/styles/card.css',
    '',
    '   ',
    ' https://example.com/card.css ',
  ])('preserves unsupported stylesheet specifiers: %s', async (href) => {
    const content = `<link rel="stylesheet" href="${href}">`
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]
    const limitation = reference?.resolutionLimitation

    expect(reference?.specifier).toBe(href)
    expect(limitation).toMatchObject({
      reason: expect.any(String),
      location: reference?.specifierLocation,
    })

    expect(limitation?.reason.length).toBeGreaterThan(0)
    expect(reference?.applicability?.limitations).toEqual([])
  })

  it.each([
    {
      authored: './styles\\card.css',
      decoded: './styles\\card.css',
    },
    {
      authored: './styles&#92;card.css',
      decoded: './styles\\card.css',
    },
    {
      authored: './styles\tcard.css',
      decoded: './styles\tcard.css',
    },
    {
      authored: './styles&#9;card.css',
      decoded: './styles\tcard.css',
    },
    {
      authored: './styles&#10;card.css',
      decoded: './styles\ncard.css',
    },
    {
      authored: './styles&#13;card.css',
      decoded: './styles\rcard.css',
    },
    {
      authored: './styles&#1;card.css',
      decoded: './styles\u0001card.css',
    },
    {
      authored: './styles&#127;card.css',
      decoded: './styles\u007fcard.css',
    },
    {
      authored: 'ht&#9;tps://example.com/card.css',
      decoded: 'ht\ttps://example.com/card.css',
    },
    {
      authored: '&#92;&#92;example.com/card.css',
      decoded: '\\\\example.com/card.css',
    },
  ])('restricts unsupported URL characters: $authored', async ({ authored, decoded }) => {
    const content = `<link rel="stylesheet" href="${authored}">`
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe(decoded)

    expect(reference?.resolutionLimitation).toEqual({
      reason: 'The stylesheet URL is not a supported relative resource reference.',
      location: reference?.specifierLocation,
    })

    expect(
      content.slice(
        reference?.specifierLocation.range.start.offset,
        reference?.specifierLocation.range.end.offset,
      ),
    ).toBe(authored)

    expect(reference?.applicability?.limitations).toEqual([])
  })

  it.each(['', 'text/css', 'TEXT/CSS'])('accepts supported stylesheet types: %s', async (type) => {
    const result = await analyze(`<link rel="stylesheet" href="./card.css" type="${type}">`)

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.externalStyleReferences?.[0]).not.toHaveProperty('resolutionLimitation')
  })

  it.each(['text/scss', 'text/plain', 'application/json'])(
    'preserves unsupported stylesheet types: %s',
    async (type) => {
      const content = `<link rel="stylesheet" href="./card.css" type="${type}">`

      const result = await analyze(content)

      expect(result.externalStyleReferences).toHaveLength(1)

      const reference = result.externalStyleReferences?.[0]
      const limitation = reference?.resolutionLimitation

      expect(reference?.specifier).toBe('./card.css')
      expect(limitation).toMatchObject({
        reason: expect.any(String),
      })

      expect(
        content.slice(
          limitation?.location.range.start.offset,
          limitation?.location.range.end.offset,
        ),
      ).toBe(`type="${type}"`)
    },
  )

  it('preserves resolution and applicability evidence independently', async () => {
    const result = await analyze(
      '<link rel="stylesheet" href="https://example.com/card.css" media="print" disabled>',
    )

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.resolutionLimitation).toBeDefined()

    expect(reference?.applicability?.conditions).toMatchObject([
      {
        kind: 'media',
        text: 'print',
        mediaType: 'print',
      },
    ])

    expect(reference?.applicability?.limitations).toMatchObject([
      {
        kind: 'disabled',
      },
    ])
  })

  it('does not transfer resolution limitations between authored occurrences', async () => {
    const result = await analyze(
      '<link rel="stylesheet" href="./card.css" type="text/plain">' +
        '<link rel="stylesheet" href="./card.css">',
    )

    expect(result.externalStyleReferences).toHaveLength(2)
    expect(result.externalStyleReferences?.[0]?.resolutionLimitation).toBeDefined()
    expect(result.externalStyleReferences?.[1]).not.toHaveProperty('resolutionLimitation')
  })
})
