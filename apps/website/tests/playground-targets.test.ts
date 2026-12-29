import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import { buildPlaygroundTargets, targetPath } from '../src/playground/targets.js'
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

async function build(files: readonly (readonly [string, string])[]) {
  const project = await analyze(files)

  return buildPlaygroundTargets(project.effectiveDocuments, project.externalTemplates)
}

describe('Playground target traversal', () => {
  it('returns a complete empty traversal for an empty workspace', async () => {
    expect(await build([])).toEqual({
      targets: [],
      complete: true,
    })
  })

  it('does not create markup targets from standalone stylesheets', async () => {
    expect(await build([['styles.css', '.card { color: red; }']])).toEqual({
      targets: [],
      complete: true,
    })
  })

  it('preserves authored element names and normalized class tokens', async () => {
    const { targets } = await build([
      [
        'index.html',
        '<!doctype html><article id="card" class=" first  second\tthird ">Saved</article>',
      ],
    ])

    const article = targets.find(({ element }) => element.tagName === 'article')

    expect(article?.name).toBe('article#card.first.second.third')

    expect(article?.element.origin).toBe('authored')
  })

  it('preserves parent relationships and document-order traversal', async () => {
    const { targets } = await build([
      [
        'index.html',
        '<!doctype html><article><section><p>First</p></section><p>Second</p></article>',
      ],
    ])

    const article = targets.find(({ name }) => name === 'article')

    const section = targets.find(({ name }) => name === 'section')

    const paragraphs = targets.filter(({ name }) => name === 'p')

    expect(article).toBeDefined()
    expect(section?.parent).toBe(article)
    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[0]?.parent).toBe(section)
    expect(paragraphs[1]?.parent).toBe(article)

    expect(section?.depth).toBe((article?.depth ?? 0) + 1)

    expect(paragraphs[0]?.depth).toBe((section?.depth ?? 0) + 1)
  })

  it('returns the complete ancestor path in root-to-target order', async () => {
    const { targets } = await build([
      ['index.html', '<!doctype html><article><section><p>Saved</p></section></article>'],
    ])

    const paragraph = targets.find(({ name }) => name === 'p')

    if (!paragraph) {
      throw new Error('Expected paragraph target')
    }

    expect(targetPath(paragraph).map(({ tagName }) => tagName)).toEqual([
      'html',
      'body',
      'article',
      'section',
      'p',
    ])

    expect(targetPath(paragraph).at(-1)).toBe(paragraph.element)
  })

  it('keeps identical element names distinct across documents and siblings', async () => {
    const { targets } = await build([
      ['first.html', '<!doctype html><p class="card">First</p><p class="card">Second</p>'],
      ['second.html', '<!doctype html><p class="card">Third</p>'],
    ])

    const cards = targets.filter(({ name }) => name === 'p.card')

    expect(cards).toHaveLength(3)

    expect(new Set(cards.map(({ key }) => key)).size).toBe(3)

    expect(cards[0]?.key).toContain('playground:///first.html')

    expect(cards[2]?.key).toContain('playground:///second.html')
  })

  it('uses React className when constructing target names', async () => {
    const { targets } = await build([
      [
        'Card.tsx',
        `export default function Card() {
          return <article id="card" className="card primary">Saved</article>
        }`,
      ],
    ])

    expect(targets.some(({ name }) => name === 'article#card.card.primary')).toBe(true)
  })

  it('excludes foreign namespace subtrees and marks traversal incomplete', async () => {
    const { targets, complete } = await build([
      [
        'index.html',
        `<!doctype html>
        <article>
          <svg><g><circle /></g></svg>
          <p>Still inspectable</p>
        </article>`,
      ],
    ])

    expect(complete).toBe(false)

    expect(targets.some(({ name }) => name === 'article')).toBe(true)

    expect(targets.some(({ name }) => name === 'p')).toBe(true)

    expect(targets.some(({ name }) => ['svg', 'g', 'circle'].includes(name))).toBe(false)
  })

  it('preserves implicit ancestors without inventing authored source locations', async () => {
    const project = await analyze([['index.html', '<!doctype html><p>Saved</p>']])

    const { targets } = buildPlaygroundTargets(
      project.effectiveDocuments,
      project.externalTemplates,
    )

    const html = targets.find(({ name }) => name === 'html')

    const body = targets.find(({ name }) => name === 'body')

    const paragraph = targets.find(({ name }) => name === 'p')

    expect(html?.element.origin).toBe('implicit')
    expect(body?.element.origin).toBe('implicit')
    expect(html?.label).toBe('html (implicit)')
    expect(body?.label).toBe('body (implicit)')
    expect(body?.parent).toBe(html)
    expect(paragraph?.parent).toBe(body)

    const presented = presentPlaygroundCascade(project)

    const presentedHtml = presented.find(({ label }) => label === 'html')

    const presentedBody = presented.find(({ label }) => label === 'body')

    const presentedParagraph = presented.find(({ label }) => label === 'p')

    expect(presentedHtml).toBeDefined()
    expect(presentedBody).toBeDefined()

    expect(presentedHtml).not.toHaveProperty('source')
    expect(presentedBody).not.toHaveProperty('source')

    expect(presentedParagraph?.source?.documentUri).toBe('playground:///index.html')
  })
})

describe('Playground target traversal fallbacks', () => {
  it('handles framework analysis without optional element data', async () => {
    const project = await analyze([['index.html', '<!doctype html><p>Saved</p>']])

    const document = project.effectiveDocuments.find(({ kind }) => kind === 'framework')

    if (!document || document.kind !== 'framework') {
      throw new Error('Expected framework document')
    }

    const { elements, ...result } = document.result

    expect(elements).toBeDefined()

    expect(
      buildPlaygroundTargets([
        {
          ...document,
          result,
        },
      ]),
    ).toEqual({
      targets: [],
      complete: result.status === 'complete',
    })
  })

  it('preserves available targets when document analysis is partial', async () => {
    const project = await analyze([['index.html', '<!doctype html><p>Saved</p>']])

    const document = project.effectiveDocuments.find(({ kind }) => kind === 'framework')

    if (!document || document.kind !== 'framework') {
      throw new Error('Expected framework document')
    }

    const { targets, complete } = buildPlaygroundTargets([
      {
        ...document,
        result: {
          ...document.result,
          status: 'partial',
        },
      },
    ])

    expect(complete).toBe(false)

    expect(targets.some(({ name }) => name === 'p')).toBe(true)
  })

  it('constructs implicit HTML ancestors for fragment-level analysis', async () => {
    const project = await analyze([
      ['index.html', '<!doctype html><article><p>Saved</p></article>'],
    ])

    const document = project.effectiveDocuments.find(({ kind }) => kind === 'framework')

    if (!document || document.kind !== 'framework') {
      throw new Error('Expected framework document')
    }

    const original = buildPlaygroundTargets([document])

    const article = original.targets.find(({ name }) => name === 'article')

    if (!article) {
      throw new Error('Expected authored article')
    }

    const { targets, complete } = buildPlaygroundTargets([
      {
        ...document,
        result: {
          ...document.result,
          elements: [article.element],
        },
      },
    ])

    expect(complete).toBe(true)

    expect(targets.map(({ name }) => name)).toEqual(['html', 'body', 'article', 'p'])

    expect(targets.map(({ depth }) => depth)).toEqual([0, 1, 2, 3])

    expect(targets.map(({ element }) => element.origin)).toEqual([
      'implicit',
      'implicit',
      'authored',
      'authored',
    ])

    expect(targets[0]?.parent).toBeNull()
    expect(targets[1]?.parent).toBe(targets[0])
    expect(targets[2]?.parent).toBe(targets[1])
    expect(targets[3]?.parent).toBe(targets[2])

    expect(targets[2]?.element).toBe(article.element)

    expect(targets[0]?.label).toBe('html (implicit)')
    expect(targets[1]?.label).toBe('body (implicit)')
  })

  it('presents declarations on implicit elements as uncertain evidence', async () => {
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

    expect(property?.explanation).toBe(
      'Declaration applicability, cascade priority or inheritance could not be established.',
    )

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: 'body',
        property: 'color',
        value: 'green',
        kind: 'neutral',
        reason: 'Potentially applicable declaration',
        source: expect.objectContaining({
          documentUri: 'playground:///index.html',
        }),
      }),
    ])
  })
})
