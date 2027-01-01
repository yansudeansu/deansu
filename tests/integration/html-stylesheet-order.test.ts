import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import {
  getProjectStylesheetOrder,
  type OrderedStylesheetOccurrence,
  type StylesheetRootOccurrence,
} from '../../packages/core/src/index.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const name = 'html-stylesheet-order'
const rootUri = `file:///tests/fixtures/projects/${name}/`

const html: SourceDocument = {
  uri: `${rootUri}index.html`,
  languageId: 'html',
  content: `
    <!doctype html>
    <html lang="en">
      <head>
        <title>Stylesheet ordering</title>
        <link rel="stylesheet" href="./styles/base.css">
        <style>.card { color: green; }</style>
        <link rel="stylesheet" href="./styles/base.css">
      </head>
      <body>
        <article class="card">Card</article>
      </body>
    </html>
  `,
}

const stylesheets: readonly SourceDocument[] = [
  {
    uri: `${rootUri}styles/base.css`,
    languageId: 'css',
    content: '@import "./shared.css"; .card { color: blue; }',
  },
  {
    uri: `${rootUri}styles/shared.css`,
    languageId: 'css',
    content: '@import "./tokens.css"; .card { padding: 1rem; }',
  },
  {
    uri: `${rootUri}styles/tokens.css`,
    languageId: 'css',
    content: ':root { --card-color: red; }',
  },
  {
    uri: `${rootUri}styles/unrelated.css`,
    languageId: 'css',
    content: '.card { color: purple; }',
  },
]

async function analyzeProject(documents: readonly SourceDocument[]) {
  const { analyzer } = createFixtureProjectAnalyzer({
    name,
    documents,
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('HTML project stylesheet ordering', () => {
  it('preserves authored stylesheet occurrences and supported import expansion', async () => {
    const result = await analyzeProject([html, ...stylesheets])
    const order = getProjectStylesheetOrder(result, html.uri)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(order.status).toBe('complete')
    expect(order.documentUri).toBe(html.uri)

    expect(order.roots.map(({ kind }) => kind)).toEqual(['external', 'embedded', 'external'])

    expect(
      order.orderedStyles.map((occurrence) =>
        occurrence.kind === 'embedded'
          ? occurrence.analysis.block.location.uri
          : occurrence.analysis.targetUri,
      ),
    ).toEqual([
      `${rootUri}styles/tokens.css`,
      `${rootUri}styles/shared.css`,
      `${rootUri}styles/base.css`,
      html.uri,
      `${rootUri}styles/tokens.css`,
      `${rootUri}styles/shared.css`,
      `${rootUri}styles/base.css`,
    ])
  })

  it('retains independent contextual import occurrences and original evidence', async () => {
    const result = await analyzeProject([html, ...stylesheets])
    const order = getProjectStylesheetOrder(result, html.uri)

    const externalRoots = order.roots.filter(
      (occurrence): occurrence is Extract<StylesheetRootOccurrence, { kind: 'external' }> =>
        occurrence.kind === 'external',
    )
    const imported = order.orderedStyles.filter(
      (occurrence): occurrence is Extract<OrderedStylesheetOccurrence, { kind: 'imported' }> =>
        occurrence.kind === 'imported',
    )

    expect(externalRoots).toHaveLength(2)
    expect(imported).toHaveLength(4)

    const [first, second] = externalRoots

    if (!first || !second || !first.analysis || !second.analysis) {
      throw new Error('Expected two analyzed external stylesheet roots')
    }

    expect(first.analysis).not.toBe(second.analysis)
    expect(first.analysis.targetUri).toBe(second.analysis.targetUri)

    expect(first.relationship.resource.reference.location.range.start.offset).toBeLessThan(
      second.relationship.resource.reference.location.range.start.offset,
    )

    for (const root of externalRoots) {
      const reference = root.relationship.resource.reference
      const { start, end } = reference.specifierLocation.range

      expect(reference.specifierLocation.uri).toBe(html.uri)
      expect(html.content.slice(start.offset, end.offset)).toBe('./styles/base.css')

      expect(
        result.resourceRelationships.some((relationship) => relationship === root.relationship),
      ).toBe(true)
    }

    expect(imported.map(({ analysis }) => analysis.importChain.length)).toEqual([2, 1, 2, 1])

    const expectedOrigins = [
      first.analysis.reference,
      first.analysis.reference,
      second.analysis.reference,
      second.analysis.reference,
    ]

    imported.forEach(({ analysis }, index) => {
      expect(result.importedStyles.includes(analysis)).toBe(true)

      if (analysis.origin.kind !== 'external') {
        throw new Error('Expected an external stylesheet import origin')
      }

      expect(analysis.origin.reference).toBe(expectedOrigins[index])
    })
  })

  it('excludes unrelated indexed stylesheets from document ordering', async () => {
    const result = await analyzeProject([html, ...stylesheets])
    const order = getProjectStylesheetOrder(result, html.uri)
    const unrelatedUri = `${rootUri}styles/unrelated.css`

    expect(result.findings.styleRules.some(({ location }) => location.uri === unrelatedUri)).toBe(
      true,
    )

    expect(order.status).toBe('complete')

    expect(
      order.orderedStyles.some(
        (occurrence) =>
          occurrence.kind !== 'embedded' && occurrence.analysis.targetUri === unrelatedUri,
      ),
    ).toBe(false)
  })

  it('preserves authored ordering independently of document registration order', async () => {
    const forward = await analyzeProject([html, ...stylesheets])
    const reversed = await analyzeProject([...stylesheets].reverse().concat(html))

    const first = getProjectStylesheetOrder(forward, html.uri)
    const second = getProjectStylesheetOrder(reversed, html.uri)

    expect(first.status).toBe('complete')
    expect(second.status).toBe('complete')
    expect(second.roots).toEqual(first.roots)
    expect(second.orderedStyles).toEqual(first.orderedStyles)
  })
})

describe('HTML stylesheet applicability and resolution', () => {
  function createHtml(content: string): SourceDocument {
    return {
      ...html,
      content: `
        <!doctype html>
        <html lang="en">
          <head>
            <title>Stylesheet applicability</title>
            ${content}
          </head>
          <body>
            <article class="card">Card</article>
          </body>
        </html>
      `,
    }
  }

  it('preserves media conditions without treating them as resolution failures', async () => {
    const document = createHtml(`
      <link rel="stylesheet" href="./styles/base.css" media="print">
      <style media="screen">.card { color: green; }</style>
    `)

    const result = await analyzeProject([document, ...stylesheets])
    const order = getProjectStylesheetOrder(result, document.uri)

    expect(result.diagnostics).toEqual([])
    expect(result.status).toBe('complete')
    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(2)
    expect(order.orderedStyles).toHaveLength(4)

    const [external, embedded] = order.roots

    if (external?.kind !== 'external' || embedded?.kind !== 'embedded') {
      throw new Error('Expected external and embedded stylesheet roots')
    }

    expect(external.relationship.target.kind).toBe('resolved')

    expect(external.relationship.resource.reference.applicability).toMatchObject({
      conditions: [{ kind: 'media', text: 'print', mediaType: 'print' }],
      limitations: [],
    })

    expect(embedded.analysis.block.applicability).toMatchObject({
      conditions: [{ kind: 'media', text: 'screen', mediaType: 'screen' }],
      limitations: [],
    })
  })

  it('preserves disabled and alternate stylesheet applicability limitations', async () => {
    const document = createHtml(`
      <link rel="stylesheet" href="./styles/base.css" disabled>
      <link rel="alternate stylesheet" href="./styles/base.css" title="Alternate">
    `)

    const result = await analyzeProject([document, ...stylesheets])
    const order = getProjectStylesheetOrder(result, document.uri)

    expect(result.diagnostics).toEqual([])
    expect(result.status).toBe('complete')
    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(2)
    expect(order.orderedStyles).toHaveLength(6)

    const [disabled, alternate] = order.roots

    if (disabled?.kind !== 'external' || alternate?.kind !== 'external') {
      throw new Error('Expected two external stylesheet roots')
    }

    expect(disabled.relationship.target.kind).toBe('resolved')
    expect(alternate.relationship.target.kind).toBe('resolved')

    expect(disabled.relationship.resource.reference.applicability).toMatchObject({
      conditions: [],
      limitations: [{ kind: 'disabled' }],
    })

    expect(alternate.relationship.resource.reference.applicability).toMatchObject({
      conditions: [],
      limitations: [{ kind: 'alternate' }],
    })
  })

  it('retains inert template stylesheet evidence without claiming runtime applicability', async () => {
    const document = createHtml(`
      <template>
        <link rel="stylesheet" href="./styles/base.css">
        <style>.card { color: green; }</style>
      </template>
    `)

    const result = await analyzeProject([document, ...stylesheets])
    const order = getProjectStylesheetOrder(result, document.uri)

    expect(result.diagnostics).toEqual([])
    expect(result.status).toBe('complete')
    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(2)

    const [external, embedded] = order.roots

    if (external?.kind !== 'external' || embedded?.kind !== 'embedded') {
      throw new Error('Expected external and embedded stylesheet roots')
    }

    expect(external.relationship.resource.reference.applicability).toMatchObject({
      limitations: [{ kind: 'inert' }],
    })

    expect(embedded.analysis.block.applicability).toMatchObject({
      limitations: [{ kind: 'inert' }],
    })
  })

  it('retains unresolved roots without introducing them into supported expansion order', async () => {
    const document = createHtml(`
      <link rel="stylesheet" href="./missing.css">
      <link rel="stylesheet" href="https://example.invalid/remote.css">
      <link rel="stylesheet" href="./styles/base.css" type="text/plain">
      <link rel="stylesheet" href="./styles/base.css">
    `)

    const result = await analyzeProject([document, ...stylesheets])
    const order = getProjectStylesheetOrder(result, document.uri)

    expect(result.diagnostics.filter(({ source }) => source === 'html')).toEqual([])
    expect(result.status).toBe('partial')
    expect(order.status).toBe('incomplete')
    expect(order.roots).toHaveLength(4)

    expect(
      order.roots.map((root) =>
        root.kind === 'external' ? root.relationship.target.kind : root.kind,
      ),
    ).toEqual(['missing', 'unsupported', 'unsupported', 'resolved'])

    expect(order.orderedStyles.map(({ kind }) => kind)).toEqual([
      'imported',
      'imported',
      'external',
    ])

    expect(result.externalStyles).toHaveLength(1)
    expect(result.importedStyles).toHaveLength(2)

    expect(result.diagnostics.filter(({ code }) => code === 'core-resource-missing')).toHaveLength(
      1,
    )

    expect(
      result.diagnostics.filter(({ code }) => code === 'core-resource-unsupported'),
    ).toHaveLength(2)
  })

  it('preserves embedded analysis when an authored base URL prevents resource resolution', async () => {
    const document = createHtml(`
      <base href="https://example.invalid/">
      <link rel="stylesheet" href="./styles/base.css">
      <style>
        @import "./styles/base.css";
        .card { color: green; }
      </style>
    `)

    const result = await analyzeProject([document, ...stylesheets])
    const order = getProjectStylesheetOrder(result, document.uri)

    expect(result.diagnostics.filter(({ source }) => source === 'html')).toEqual([])
    expect(result.status).toBe('partial')
    expect(order.status).toBe('incomplete')
    expect(order.roots).toHaveLength(2)
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toEqual([])

    const [external, embedded] = order.roots

    if (external?.kind !== 'external' || embedded?.kind !== 'embedded') {
      throw new Error('Expected external and embedded stylesheet roots')
    }

    expect(external.relationship.target.kind).toBe('unsupported')
    expect(external.relationship.resource.reference.resolutionLimitation).toBeDefined()
    expect(embedded.analysis.block.resolutionLimitation).toBeDefined()

    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded.analysis }])

    expect(
      result.diagnostics.filter(({ code }) => code === 'core-resource-unsupported'),
    ).toHaveLength(2)
  })
})

describe('Incremental HTML stylesheet ordering', () => {
  function requireStylesheet(filename: string): SourceDocument {
    const document = stylesheets.find(({ uri }) => uri === `${rootUri}styles/${filename}`)

    if (!document) {
      throw new Error(`Expected fixture stylesheet: ${filename}`)
    }

    return document
  }

  function createIncrementalProject() {
    const { analyzer, provider } = createFixtureProjectAnalyzer({
      name,
      documents: [html, ...stylesheets],
    })

    async function analyze() {
      const update = await analyzer.analyze()

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      return update.result
    }

    async function expectFullReanalysis(result: Awaited<ReturnType<typeof analyze>>) {
      const fresh = await analyzeProject(provider.list())

      expect(result.status).toBe(fresh.status)
      expect(result.diagnostics).toEqual(fresh.diagnostics)

      expect(getProjectStylesheetOrder(result, html.uri)).toEqual(
        getProjectStylesheetOrder(fresh, html.uri),
      )
    }

    return { provider, analyze, expectFullReanalysis }
  }

  function orderedUris(order: ReturnType<typeof getProjectStylesheetOrder>) {
    return order.orderedStyles.map((occurrence) =>
      occurrence.kind === 'embedded'
        ? occurrence.analysis.block.location.uri
        : occurrence.analysis.targetUri,
    )
  }

  it('removes external occurrences and restores them when the stylesheet returns', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const base = requireStylesheet('base.css')
    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    expect(original.status).toBe('complete')
    expect(original.orderedStyles).toHaveLength(7)

    expect(provider.remove(base.uri)).toBe(true)

    const missing = await analyze()
    const order = getProjectStylesheetOrder(missing, html.uri)

    expect(order.status).toBe('incomplete')
    expect(
      order.roots.map((root) =>
        root.kind === 'external' ? root.relationship.target.kind : root.kind,
      ),
    ).toEqual(['missing', 'embedded', 'missing'])

    expect(orderedUris(order)).toEqual([html.uri])
    expect(missing.externalStyles).toEqual([])
    expect(missing.importedStyles).toEqual([])
    expect(missing.diagnostics.filter(({ code }) => code === 'core-resource-missing')).toHaveLength(
      2,
    )

    await expectFullReanalysis(missing)

    provider.register(base)

    const recovered = await analyze()

    expect(recovered.diagnostics).toEqual([])
    expect(getProjectStylesheetOrder(recovered, html.uri)).toEqual(original)

    await expectFullReanalysis(recovered)

    expect(original.status).toBe('complete')
    expect(original.orderedStyles).toHaveLength(7)
    expect(getProjectStylesheetOrder(initial, html.uri)).toEqual(original)
  })

  it('preserves unaffected occurrences when a transitive import disappears', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const tokens = requireStylesheet('tokens.css')
    const shared = requireStylesheet('shared.css')
    const base = requireStylesheet('base.css')

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    expect(provider.remove(tokens.uri)).toBe(true)

    const missing = await analyze()
    const order = getProjectStylesheetOrder(missing, html.uri)

    expect(order.status).toBe('incomplete')
    expect(orderedUris(order)).toEqual([shared.uri, base.uri, html.uri, shared.uri, base.uri])

    expect(missing.externalStyles).toHaveLength(2)
    expect(missing.importedStyles).toHaveLength(2)

    await expectFullReanalysis(missing)

    provider.register(tokens)

    const recovered = await analyze()

    expect(recovered.diagnostics).toEqual([])
    expect(getProjectStylesheetOrder(recovered, html.uri)).toEqual(original)

    await expectFullReanalysis(recovered)

    expect(original.orderedStyles).toHaveLength(7)
  })

  it('refreshes imported stylesheet evidence after dependency content changes', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const tokens = requireStylesheet('tokens.css')
    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    provider.register({
      ...tokens,
      content: '.replacement { color: orange; }',
    })

    const updated = await analyze()
    const order = getProjectStylesheetOrder(updated, html.uri)

    expect(order.status).toBe('complete')
    expect(orderedUris(order)).toEqual(orderedUris(original))

    const occurrences = order.orderedStyles.filter(
      (occurrence) =>
        occurrence.kind === 'imported' && occurrence.analysis.targetUri === tokens.uri,
    )

    expect(occurrences).toHaveLength(2)

    for (const { analysis } of occurrences) {
      expect(analysis.result.classDefinitions.map(({ name }) => name)).toEqual(['replacement'])
    }

    expect(
      initial.importedStyles.flatMap(({ result }) =>
        result.classDefinitions.map(({ name }) => name),
      ),
    ).not.toContain('replacement')

    await expectFullReanalysis(updated)
  })

  it('refreshes authored and expanded ordering after stylesheet roots move', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    const link = '<link rel="stylesheet" href="./styles/base.css">'
    const style = '<style>.card { color: green; }</style>'

    const previous = `${link}\n        ${style}\n        ${link}`
    const replacement = `${style}\n        ${link}\n        ${link}`

    expect(html.content).toContain(previous)

    provider.register({
      ...html,
      content: html.content.replace(previous, replacement),
    })

    const updated = await analyze()
    const order = getProjectStylesheetOrder(updated, html.uri)

    expect(order.status).toBe('complete')
    expect(order.roots.map(({ kind }) => kind)).toEqual(['embedded', 'external', 'external'])

    expect(orderedUris(order)).toEqual([
      html.uri,
      ...orderedUris(original).filter((uri) => uri !== html.uri),
    ])

    expect(original.roots.map(({ kind }) => kind)).toEqual(['external', 'embedded', 'external'])

    await expectFullReanalysis(updated)
  })

  it('removes obsolete occurrences when authored links are removed or replaced', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)
    const unrelated = requireStylesheet('unrelated.css')

    const link = '<link rel="stylesheet" href="./styles/base.css">'

    provider.register({
      ...html,
      content: html.content
        .replace(link, '<link rel="stylesheet" href="./styles/unrelated.css">')
        .replace(link, ''),
    })

    const updated = await analyze()
    const order = getProjectStylesheetOrder(updated, html.uri)

    expect(order.status).toBe('complete')
    expect(order.roots.map(({ kind }) => kind)).toEqual(['external', 'embedded'])
    expect(orderedUris(order)).toEqual([unrelated.uri, html.uri])

    expect(updated.externalStyles).toHaveLength(1)
    expect(updated.importedStyles).toEqual([])

    expect(original.orderedStyles).toHaveLength(7)

    await expectFullReanalysis(updated)
  })

  it('refreshes applicability evidence without changing resource expansion', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    provider.register({
      ...html,
      content: html.content
        .replace(
          '<link rel="stylesheet" href="./styles/base.css">',
          '<link rel="stylesheet" href="./styles/base.css" media="print" disabled>',
        )
        .replace('<style>', '<style media="screen">'),
    })

    const updated = await analyze()
    const order = getProjectStylesheetOrder(updated, html.uri)

    expect(order.status).toBe('complete')
    expect(updated.diagnostics).toEqual([])
    expect(orderedUris(order)).toEqual(orderedUris(original))

    const [external, embedded, unchanged] = order.roots

    if (
      external?.kind !== 'external' ||
      embedded?.kind !== 'embedded' ||
      unchanged?.kind !== 'external'
    ) {
      throw new Error('Expected external, embedded and external roots')
    }

    expect(external.relationship.resource.reference.applicability).toMatchObject({
      conditions: [{ kind: 'media', text: 'print', mediaType: 'print' }],
      limitations: [{ kind: 'disabled' }],
    })

    expect(embedded.analysis.block.applicability).toMatchObject({
      conditions: [{ kind: 'media', text: 'screen', mediaType: 'screen' }],
      limitations: [],
    })

    expect(unchanged.relationship.resource.reference.applicability).toEqual({
      conditions: [],
      limitations: [],
    })

    const previous = original.roots[0]

    if (previous?.kind !== 'external') {
      throw new Error('Expected original external root')
    }

    expect(previous.relationship.resource.reference.applicability).toEqual({
      conditions: [],
      limitations: [],
    })

    await expectFullReanalysis(updated)
  })

  it('invalidates and restores contextual resources when resolution becomes restricted', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)

    provider.register({
      ...html,
      content: html.content.replace('<head>', '<head><base href="https://example.invalid/">'),
    })

    const restricted = await analyze()
    const order = getProjectStylesheetOrder(restricted, html.uri)

    expect(order.status).toBe('incomplete')
    expect(
      order.roots.map((root) =>
        root.kind === 'external' ? root.relationship.target.kind : root.kind,
      ),
    ).toEqual(['unsupported', 'embedded', 'unsupported'])

    expect(orderedUris(order)).toEqual([html.uri])
    expect(restricted.externalStyles).toEqual([])
    expect(restricted.importedStyles).toEqual([])
    expect(
      restricted.diagnostics.filter(({ code }) => code === 'core-resource-unsupported'),
    ).toHaveLength(2)

    await expectFullReanalysis(restricted)

    provider.register(html)

    const recovered = await analyze()

    expect(recovered.diagnostics).toEqual([])
    expect(getProjectStylesheetOrder(recovered, html.uri)).toEqual(original)

    await expectFullReanalysis(recovered)

    expect(original.status).toBe('complete')
    expect(original.orderedStyles).toHaveLength(7)
  })

  it('removes document ordering without discarding unrelated authored findings', async () => {
    const { provider, analyze, expectFullReanalysis } = createIncrementalProject()

    const initial = await analyze()
    const original = getProjectStylesheetOrder(initial, html.uri)
    const unrelated = requireStylesheet('unrelated.css')

    expect(provider.remove(html.uri)).toBe(true)

    const updated = await analyze()
    const order = getProjectStylesheetOrder(updated, html.uri)

    expect(order).toEqual({
      documentUri: html.uri,
      status: 'unavailable',
      limitations: [{ reason: 'framework-unavailable', documentUri: html.uri }],
      roots: [],
      orderedStyles: [],
    })

    expect(updated.externalStyles).toEqual([])
    expect(updated.importedStyles).toEqual([])
    expect(updated.resourceRelationships.some(({ importerUri }) => importerUri === html.uri)).toBe(
      false,
    )

    expect(
      updated.findings.styleRules.filter(({ location }) => location.uri === unrelated.uri),
    ).toEqual(initial.findings.styleRules.filter(({ location }) => location.uri === unrelated.uri))

    expect(original.status).toBe('complete')
    expect(original.orderedStyles).toHaveLength(7)

    await expectFullReanalysis(updated)

    provider.register(html)

    const recovered = await analyze()

    expect(getProjectStylesheetOrder(recovered, html.uri)).toEqual(original)

    await expectFullReanalysis(recovered)
  })
})
