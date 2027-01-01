import { describe, expect, it } from 'vitest'
import { createHtmlAdapter } from '../src/adapter.js'

function analyze(content: string, mode: 'document' | 'fragment' = 'document') {
  return createHtmlAdapter({ mode }).analyze({
    uri: 'file:///workspace/host.html',
    languageId: 'html',
    content,
  })
}

describe('authored HTML script references', () => {
  it.each([
    ['<script src="./entry.js"></script>', 'classic', './entry.js'],
    ['<script src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script type="module" src="./entry.ts"></script>', 'module', './entry.ts'],
    ['<script TYPE="MODULE" SRC=entry.js></script>', 'module', 'entry.js'],
    ['<script type="text/javascript" src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script type="" src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script language="javascript" src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script async src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script defer src="entry.js"></script>', 'classic', 'entry.js'],
    ['<script nomodule src="entry.js"></script>', 'classic', 'entry.js'],
  ])('retains authored evidence for %s', async (content, kind, specifier) => {
    const document = '<!doctype html>' + content
    const result = await analyze(document)

    expect(result.status).toBe('complete')
    expect(result.htmlScriptReferences).toHaveLength(1)

    const reference = result.htmlScriptReferences?.[0]

    expect(reference).toMatchObject({ kind, specifier })
    expect(reference?.resolutionLimitation).toBeUndefined()
    expect(reference?.location.uri).toBe('file:///workspace/host.html')

    expect(
      document.slice(
        reference?.specifierLocation.range.start.offset,
        reference?.specifierLocation.range.end.offset,
      ),
    ).toBe(specifier)

    expect(result.moduleImports).toBeUndefined()
    expect(result.applicationEntries).toEqual([])
  })

  it.each([
    '<script>bootstrap()</script>',
    '<script type="application/json" src="data.js"></script>',
    '<script type="importmap" src="imports.js"></script>',
    '<script type="speculationrules" src="rules.js"></script>',
    '<script type="text/plain" src="entry.js"></script>',
    '<script language="vbscript" src="entry.js"></script>',
    '<template><script src="entry.js"></script></template>',
    '<template><template><script src="entry.js"></script></template></template>',
    '<svg><script src="entry.js"></script></svg>',
    '<!-- <script src="entry.js"></script> -->',
    '<div data-src="entry.js"></div>',
    '<link rel="modulepreload" href="entry.js">',
  ])('does not infer an external script from %s', async (content) => {
    const result = await analyze(content)

    expect(result.htmlScriptReferences).toEqual([])
    expect(result.applicationEntries).toEqual([])
  })

  it.each([
    '',
    '/entry.js',
    '//example.com/entry.js',
    'https://example.com/entry.js',
    'data:text/javascript,bootstrap()',
    './entry.js?version=1',
    './entry.js#fragment',
    './%65ntry.js',
    './folder\\entry.js',
  ])('retains unsupported URL evidence for %s', async (specifier) => {
    const result = await analyze(`<script src="${specifier}"></script>`)

    expect(result.htmlScriptReferences).toHaveLength(1)
    expect(result.htmlScriptReferences?.[0]).toMatchObject({
      specifier,
      resolutionLimitation: {
        reason: expect.any(String),
      },
    })
  })

  it('preserves decoded specifiers and original authored locations', async () => {
    const content = '<script type="module" src="./a&amp;b.js"></script>'
    const result = await analyze(content)
    const reference = result.htmlScriptReferences?.[0]

    expect(reference?.specifier).toBe('./a&b.js')
    expect(
      content.slice(
        reference?.specifierLocation.range.start.offset,
        reference?.specifierLocation.range.end.offset,
      ),
    ).toBe('./a&amp;b.js')
  })

  it('retains repeated authored occurrences in source order', async () => {
    const content =
      '<script src="first.js"></script>' +
      '<script type="module" src="second.js"></script>' +
      '<script src="first.js"></script>'

    const result = await analyze(content)
    const references = result.htmlScriptReferences ?? []

    expect(references.map(({ specifier }) => specifier)).toEqual([
      'first.js',
      'second.js',
      'first.js',
    ])

    expect(new Set(references.map(({ location }) => location.range.start.offset)).size).toBe(3)
  })

  it('preserves authored base URL uncertainty', async () => {
    const result = await analyze(
      '<base href="./assets/"><script type="module" src="entry.js"></script>',
    )

    expect(result.htmlScriptReferences?.[0]?.resolutionLimitation?.reason).toContain(
      'authored HTML base URL',
    )
  })

  it('does not apply an inert template base URL', async () => {
    const result = await analyze(
      '<template><base href="./assets/"></template><script src="entry.js"></script>',
    )

    expect(result.htmlScriptReferences?.[0]?.resolutionLimitation).toBeUndefined()
  })

  it('does not discover application host scripts in fragment mode', async () => {
    const result = await analyze('<script src="entry.js"></script>', 'fragment')

    expect(result.htmlScriptReferences).toEqual([])
  })

  it('keeps script references independent of HTML entry evidence and styles', async () => {
    const result = await analyze(
      '<html><head><script type="module" src="entry.js"></script></head>' +
        '<body><style>.card { color: red }</style></body></html>',
    )

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.htmlScriptReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.moduleImports).toBeUndefined()
  })
})
