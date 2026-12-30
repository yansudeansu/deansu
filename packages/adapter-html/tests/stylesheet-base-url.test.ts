import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createHtmlAdapter } from '../src/index.js'

const linkedStylesheet = '<link rel="stylesheet" href="./card.css">'
const embeddedStylesheet = '<style>@import "./theme.css"; .card { color: red; }</style>'

const stylesheets = linkedStylesheet + embeddedStylesheet

async function analyze(content: string, mode: 'document' | 'fragment' = 'fragment') {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  return createHtmlAdapter({ mode }).analyze(document)
}

function readText(content: string, location?: SourceLocation) {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('HTML stylesheet base URL limitations', () => {
  it.each([
    './assets/',
    '../styles/',
    '/assets/',
    'https://example.com/assets/',
    '//example.com/assets/',
    '',
  ])('restricts stylesheet resolution with an authored base href: %s', async (href) => {
    const base = `<base href="${href}">`
    const content = base + stylesheets
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]
    const block = result.styleBlocks[0]

    expect(reference?.specifier).toBe('./card.css')

    expect(reference?.resolutionLimitation).toMatchObject({
      reason: expect.any(String),
    })

    expect(block?.resolutionLimitation).toEqual(reference?.resolutionLimitation)

    expect(readText(content, reference?.resolutionLimitation?.location)).toBe(`href="${href}"`)

    expect(readText(content, block?.location)).toBe('@import "./theme.css"; .card { color: red; }')

    expect(reference?.applicability?.limitations).toEqual([])
    expect(block?.applicability?.limitations).toEqual([])
  })

  it('preserves base URL evidence in complete HTML documents', async () => {
    const content =
      '<!doctype html><html><head>' +
      '<base href="./assets/">' +
      stylesheets +
      '</head><body></body></html>'

    const result = await analyze(content, 'document')

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]?.resolutionLimitation).toBeDefined()

    expect(result.styleBlocks[0]?.resolutionLimitation).toBeDefined()
  })

  it.each([
    '',
    '<base>',
    '<base target="_blank">',
    '<template><base href="./assets/"></template>',
    '<template><template><base href="./assets/"></template></template>',
    '<svg><base href="./assets/"></base></svg>',
  ])('does not restrict document resolution without a relevant base: %s', async (markup) => {
    const result = await analyze(markup + stylesheets)

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]).not.toHaveProperty('resolutionLimitation')

    expect(result.styleBlocks[0]).not.toHaveProperty('resolutionLimitation')
  })

  it('restricts stylesheets authored before the base element', async () => {
    const content = stylesheets + '<base href="./assets/">'
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]?.resolutionLimitation).toBeDefined()

    expect(result.styleBlocks[0]?.resolutionLimitation).toBeDefined()
  })

  it('preserves the first authored base href location', async () => {
    const content =
      '<base target="_blank">' + '<base href="./first/">' + '<base href="./second/">' + stylesheets

    const result = await analyze(content)

    const limitation = result.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()

    expect(readText(content, limitation?.location)).toBe('href="./first/"')

    expect(result.styleBlocks[0]?.resolutionLimitation).toEqual(limitation)
  })

  it('ignores template base elements when selecting document base evidence', async () => {
    const content =
      '<template><base href="./inert/"></template>' + '<base href="./document/">' + stylesheets

    const result = await analyze(content)

    const limitation = result.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()

    expect(readText(content, limitation?.location)).toBe('href="./document/"')

    expect(result.styleBlocks[0]?.resolutionLimitation).toEqual(limitation)
  })

  it('preserves original encoded base attribute evidence', async () => {
    const content = '<base href="./a&amp;b/">' + stylesheets

    const result = await analyze(content)

    const limitation = result.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()

    expect(readText(content, limitation?.location)).toBe('href="./a&amp;b/"')
  })

  it('conservatively restricts resolution for a boolean base href', async () => {
    const content = '<base href>' + stylesheets
    const result = await analyze(content)

    const limitation = result.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()
    expect(readText(content, limitation?.location)).toBe('href')

    expect(result.styleBlocks[0]?.resolutionLimitation).toEqual(limitation)
  })

  it('retains more specific unsupported URL evidence', async () => {
    const content =
      '<base href="./assets/">' + '<link rel="stylesheet" href="https://example.com/card.css">'

    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.resolutionLimitation).toBeDefined()

    expect(reference?.resolutionLimitation?.location).toEqual(reference?.specifierLocation)
  })

  it('retains more specific unsupported stylesheet type evidence', async () => {
    const content =
      '<base href="./assets/">' + '<link rel="stylesheet" href="./card.css" type="text/plain">'

    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const limitation = result.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()

    expect(readText(content, limitation?.location)).toBe('type="text/plain"')
  })

  it('preserves media conditions alongside base URL limitations', async () => {
    const result = await analyze(
      '<base href="./assets/">' +
        '<link rel="stylesheet" href="./card.css" media="print">' +
        '<style media="screen">.card { color: red; }</style>',
    )

    const reference = result.externalStyleReferences?.[0]
    const block = result.styleBlocks[0]

    expect(reference?.resolutionLimitation).toBeDefined()
    expect(block?.resolutionLimitation).toBeDefined()

    expect(reference?.applicability?.conditions).toMatchObject([
      { kind: 'media', text: 'print', mediaType: 'print' },
    ])

    expect(block?.applicability?.conditions).toMatchObject([
      { kind: 'media', text: 'screen', mediaType: 'screen' },
    ])
  })
})
