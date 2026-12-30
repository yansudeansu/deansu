import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createHtmlAdapter, htmlAdapter } from '../src/index.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }
}

async function analyzeStylesheets(content: string) {
  const adapter = createHtmlAdapter({ mode: 'fragment' })
  return adapter.analyze(createDocument(content))
}

describe('HTML external stylesheet discovery', () => {
  it('discovers authored stylesheet references in complete documents', async () => {
    const content =
      '<!doctype html><html><head><link rel="stylesheet" href="./card.css"></head><body></body></html>'

    const result = await htmlAdapter.analyze(createDocument(content))

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toMatchObject([
      {
        resolutionMode: 'relative-url',
        specifier: './card.css',
        languageId: 'css',
        scopes: [],
      },
    ])
  })

  it('preserves exact authored reference and specifier locations', async () => {
    const content = '<link rel="stylesheet" href="./card.css">'
    const result = await analyzeStylesheets(content)

    expect(result.externalStyleReferences).toMatchObject([
      {
        specifier: './card.css',
        location: {
          uri: 'file:///index.html',
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: content.length, offset: content.length },
          },
        },
        specifierLocation: {
          uri: 'file:///index.html',
          range: {
            start: {
              line: 0,
              column: content.indexOf('./card.css'),
              offset: content.indexOf('./card.css'),
            },
            end: {
              line: 0,
              column: content.indexOf('./card.css') + './card.css'.length,
              offset: content.indexOf('./card.css') + './card.css'.length,
            },
          },
        },
      },
    ])
  })

  it.each([
    'stylesheet',
    'STYLESHEET',
    'StyleSheet',
    'stylesheet other',
    'other stylesheet',
    'other\tstylesheet\n',
  ])('recognizes stylesheet relationship tokens: %s', async (rel) => {
    const result = await analyzeStylesheets(`<link rel="${rel}" href="./card.css">`)

    expect(result.externalStyleReferences).toMatchObject([{ specifier: './card.css' }])
  })

  it.each(['preload', 'prefetch', 'icon', 'canonical', 'notstylesheet', 'stylesheet-other', ''])(
    'ignores unrelated relationship tokens: %s',
    async (rel) => {
      const result = await analyzeStylesheets(`<link rel="${rel}" href="./card.css">`)

      expect(result.externalStyleReferences).toEqual([])
    },
  )

  it('preserves repeated references in authored order', async () => {
    const content =
      '<link rel="stylesheet" href="./a.css">' +
      '<link rel="stylesheet" href="./b.css">' +
      '<link rel="stylesheet" href="./a.css">'

    const result = await analyzeStylesheets(content)
    const references = result.externalStyleReferences ?? []

    expect(references.map((reference) => reference.specifier)).toEqual([
      './a.css',
      './b.css',
      './a.css',
    ])

    expect(references.map((reference) => reference.location.range.start.offset)).toEqual([
      0,
      content.indexOf('<link', 1),
      content.lastIndexOf('<link'),
    ])
  })

  it('preserves ordering evidence across embedded and external stylesheets', async () => {
    const content =
      '<link rel="stylesheet" href="./first.css">' +
      '<style>.card {}</style>' +
      '<link rel="stylesheet" href="./last.css">'

    const result = await analyzeStylesheets(content)

    const stylesheets = [
      ...result.styleBlocks.map((block) => ({
        kind: 'embedded',
        location: block.location,
      })),
      ...(result.externalStyleReferences ?? []).map((reference) => ({
        kind: reference.specifier,
        location: reference.location,
      })),
    ].sort((left, right) => left.location.range.start.offset - right.location.range.start.offset)

    expect(stylesheets.map((stylesheet) => stylesheet.kind)).toEqual([
      './first.css',
      'embedded',
      './last.css',
    ])
  })

  it('preserves decoded specifiers and original authored attribute locations', async () => {
    const content = '<link rel="stylesheet" href="./a&amp;b.css">'
    const result = await analyzeStylesheets(content)
    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe('./a&b.css')
    expect(
      content.slice(
        reference?.specifierLocation.range.start.offset,
        reference?.specifierLocation.range.end.offset,
      ),
    ).toBe('./a&amp;b.css')
  })

  it('supports unquoted attributes and uppercase attribute names', async () => {
    const result = await analyzeStylesheets('<LINK REL=stylesheet HREF=./card.css>')

    expect(result.externalStyleReferences).toMatchObject([{ specifier: './card.css' }])
  })

  it('ignores foreign namespace link elements', async () => {
    const result = await analyzeStylesheets(
      '<svg><link rel="stylesheet" href="./card.css"></link></svg>',
    )

    expect(result.externalStyleReferences).toEqual([])
  })

  it('returns an empty collection when no stylesheet links are authored', async () => {
    const result = await analyzeStylesheets('<div class="card"></div>')

    expect(result.externalStyleReferences).toEqual([])
  })
})
