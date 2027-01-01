import { collectMarkupContexts, collectMarkupTargets } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function analyze(files: readonly (readonly [string, string])[]) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return update.result
}

async function frameworkDocument(html: string) {
  const project = await analyze([['index.html', html]])

  const document = project.effectiveDocuments.find(({ kind }) => kind === 'framework')

  if (!document || document.kind !== 'framework') {
    throw new Error('Expected framework document')
  }

  return document
}

describe('Playground target traversal', () => {
  it('returns no contexts or targets for an empty workspace', async () => {
    const project = await analyze([])

    expect(collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)).toEqual([])

    expect(collectPlaygroundContextualTargets(project)).toEqual([])
  })

  it('does not create markup targets from standalone stylesheets', async () => {
    const project = await analyze([['styles.css', '.card { color: red; }']])

    expect(collectPlaygroundContextualTargets(project)).toEqual([])
    expect(presentPlaygroundCascade(project)).toEqual([])
  })

  it('preserves authored element names and normalized class tokens', async () => {
    const project = await analyze([
      [
        'index.html',
        '<!doctype html><article id="card" class=" first  second\tthird ">Saved</article>',
      ],
    ])

    const article = presentPlaygroundCascade(project).find(
      ({ label }) => label === 'article#card.first.second.third',
    )

    expect(article?.source?.documentUri).toBe('playground:///index.html')
  })

  it('preserves parent relationships and document-order traversal', async () => {
    const project = await analyze([
      [
        'index.html',
        '<!doctype html><article><section><p>First</p></section><p>Second</p></article>',
      ],
    ])

    const targets = presentPlaygroundCascade(project)

    const article = targets.find(({ label }) => label === 'article')
    const section = targets.find(({ label }) => label === 'section')
    const paragraphs = targets.filter(({ label }) => label === 'p')

    if (!article || !section) {
      throw new Error('Missing authored ancestors')
    }

    expect(section.parentId).toBe(article.id)

    expect(paragraphs.map(({ parentId }) => parentId)).toEqual([section.id, article.id])

    const paths = collectPlaygroundContextualTargets(project)
      .filter(({ target }) => target.element.tagName === 'p')
      .map(({ target }) => target.path.map(({ tagName }) => tagName))

    expect(paths).toEqual([
      ['html', 'body', 'article', 'section', 'p'],
      ['html', 'body', 'article', 'p'],
    ])
  })

  it('returns the complete ancestor path in root-to-target order', async () => {
    const project = await analyze([
      ['index.html', '<!doctype html><article><section><p>Saved</p></section></article>'],
    ])

    const paragraph = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'p',
    )?.target

    if (!paragraph) {
      throw new Error('Expected paragraph target')
    }

    expect(paragraph.path.map(({ tagName }) => tagName)).toEqual([
      'html',
      'body',
      'article',
      'section',
      'p',
    ])

    expect(paragraph.path.at(-1)).toBe(paragraph.element)
  })

  it('keeps identical element names distinct across documents and siblings', async () => {
    const project = await analyze([
      ['first.html', '<!doctype html><p class="card">First</p><p class="card">Second</p>'],
      ['second.html', '<!doctype html><p class="card">Third</p>'],
    ])

    const cards = presentPlaygroundCascade(project).filter(({ label }) => label === 'p.card')

    expect(cards).toHaveLength(3)

    expect(new Set(cards.map(({ id }) => id)).size).toBe(3)

    expect(cards.map(({ source }) => source?.documentUri)).toEqual([
      'playground:///first.html',
      'playground:///first.html',
      'playground:///second.html',
    ])
  })

  it('uses React className when constructing target names', async () => {
    const project = await analyze([
      [
        'Card.tsx',
        `export default function Card() {
          return <article id="card" className="card primary">Saved</article>
        }`,
      ],
    ])

    expect(presentPlaygroundCascade(project)).toContainEqual(
      expect.objectContaining({
        label: 'article#card.card.primary',
      }),
    )
  })

  it('preserves SVG namespace evidence and the following HTML sibling', async () => {
    const project = await analyze([
      [
        'index.html',
        `<!doctype html>
        <article>
          <svg><g><circle /></g></svg>
          <p>Still inspectable</p>
        </article>`,
      ],
    ])

    const entries = collectPlaygroundContextualTargets(project)

    const circle = entries.find(({ target }) => target.element.tagName === 'circle')

    const paragraph = entries.find(({ target }) => target.element.tagName === 'p')

    expect(circle?.target.path.slice(-4).map(({ tagName }) => tagName)).toEqual([
      'article',
      'svg',
      'g',
      'circle',
    ])

    expect(circle?.target.path.slice(-3).map(({ namespace }) => namespace)).toEqual([
      'http://www.w3.org/2000/svg',
      'http://www.w3.org/2000/svg',
      'http://www.w3.org/2000/svg',
    ])

    expect(paragraph?.target.element.namespace).toBe('http://www.w3.org/1999/xhtml')

    expect(paragraph?.target.path.at(-2)?.tagName).toBe('article')
  })

  it('preserves implicit ancestors without inventing authored source locations', async () => {
    const project = await analyze([['index.html', '<!doctype html><p>Saved</p>']])

    const paragraph = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'p',
    )

    expect(paragraph?.target.path.map(({ tagName, origin }) => [tagName, origin])).toEqual([
      ['html', 'implicit'],
      ['body', 'implicit'],
      ['p', 'authored'],
    ])
    const presented = presentPlaygroundCascade(project)

    const presentedHtml = presented.find(({ label }) => label === 'html')

    const presentedBody = presented.find(({ label }) => label === 'body')

    const presentedParagraph = presented.find(({ label }) => label === 'p')

    expect(presentedHtml).toBeDefined()

    expect(presentedBody?.parentId).toBe(presentedHtml?.id)
    expect(presentedParagraph?.parentId).toBe(presentedBody?.id)
    expect(presentedBody).toBeDefined()

    expect(presentedHtml).not.toHaveProperty('source')
    expect(presentedBody).not.toHaveProperty('source')

    expect(presentedParagraph?.source?.documentUri).toBe('playground:///index.html')
  })
})

describe('Playground target traversal fallbacks', () => {
  it('distinguishes unavailable markup from empty markup', async () => {
    const document = await frameworkDocument('<!doctype html><p>Saved</p>')

    const { elements, ...result } = document.result

    expect(elements).toBeDefined()

    const contexts = collectMarkupContexts([{ ...document, result }], [])

    expect(contexts).toMatchObject([{ status: 'unavailable', elements: [] }])

    expect(contexts.flatMap(collectMarkupTargets)).toEqual([])
  })

  it('preserves available targets when document analysis is partial', async () => {
    const document = await frameworkDocument('<!doctype html><p>Saved</p>')

    const contexts = collectMarkupContexts(
      [
        {
          ...document,
          result: {
            ...document.result,
            status: 'partial',
          },
        },
      ],
      [],
    )

    expect(contexts).toMatchObject([{ status: 'incomplete' }])

    expect(
      contexts.flatMap(collectMarkupTargets).some(({ element }) => element.tagName === 'p'),
    ).toBe(true)
  })

  it('keeps an isolated fragment rooted at the supplied article', async () => {
    const document = await frameworkDocument('<!doctype html><article><p>Saved</p></article>')

    const article = collectMarkupContexts([document], [])
      .flatMap(collectMarkupTargets)
      .find(({ element }) => element.tagName === 'article')?.element

    if (!article) {
      throw new Error('Expected authored article')
    }

    const contexts = collectMarkupContexts(
      [
        {
          ...document,
          result: {
            ...document.result,
            elements: [article],
          },
        },
      ],
      [],
    )

    expect(contexts).toMatchObject([{ status: 'complete' }])

    const targets = contexts.flatMap(collectMarkupTargets)

    expect(targets.map(({ path }) => path.map(({ tagName }) => tagName))).toEqual([
      ['article'],
      ['article', 'p'],
    ])

    expect(targets[0]?.element).toBe(article)
    expect(targets[1]?.path[0]).toBe(article)
  })

  it('ranks authored CSS on an implicit body without inventing a markup source', async () => {
    const project = await analyze([
      [
        'index.html',
        `<!doctype html>
        <style>body { color: green; }</style>
        <p>Saved</p>`,
      ],
    ])

    const targets = presentPlaygroundCascade(project)

    const body = targets.find(({ label }) => label === 'body')

    expect(body).toBeDefined()
    expect(body).not.toHaveProperty('source')

    const property = body?.properties.find(({ name }) => name === 'color')

    expect(property?.status).toBe('Established priority')
    expect(property?.explanation).toContain('on <body>')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: 'body',
        property: 'color',
        value: 'green',
        kind: 'leading',
        reason: 'Highest priority',
        source: expect.objectContaining({
          documentUri: 'playground:///index.html',
        }),
      }),
    ])
  })
})
