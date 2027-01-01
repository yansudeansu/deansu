import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import {
  collectPlaygroundContextualTargets,
  getPlaygroundContextualProperties,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function analyze(html: string, css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html><html><head><link rel="stylesheet" href="./styles.css"></head><body>${html}</body></html>`,
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)
  workspace = addPlaygroundFile(workspace, null, 'unrelated.css', '.notice { width: 999px }')

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed playground analysis')
  }

  const project = update.result
  const entry = collectPlaygroundContextualTargets(project).find(
    ({ target }) => target.element.tagName === 'p',
  )

  if (!entry) {
    throw new Error('Expected contextual paragraph')
  }

  return { project, entry }
}

describe('Core-powered playground cascade', () => {
  it('presents established external stylesheet priority', async () => {
    const { project, entry } = await analyze(
      '<p class="notice primary">Saved</p>',
      '.notice { width: 20px } .notice.primary { width: 30px }',
    )

    expect(entry.association.occurrences).toHaveLength(1)

    const report = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(report.ranking.status).toBe('established')
    expect(report.ranking.leading?.declaration.value.trim()).toBe('30px')

    const target = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({ value: '30px', kind: 'leading' }),
      expect.objectContaining({ value: '20px', kind: 'lower' }),
    ])

    expect(
      property?.declarations.every(
        ({ source }) => source?.documentUri === 'playground:///styles.css',
      ),
    ).toBe(true)
  })

  it('preserves neutral presentation for conditional priority', async () => {
    const { project, entry } = await analyze(
      '<p class="notice primary">Saved</p>',
      '.notice { width: 20px } .notice.primary:hover { width: 30px }',
    )

    const report = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(report.ranking.status).toBe('conditional')

    const target = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toHaveLength(2)
    expect(property?.declarations.every(({ kind }) => kind === 'neutral')).toBe(true)
  })

  it('includes inline-only properties and inline precedence', async () => {
    const { project, entry } = await analyze(
      '<p class="notice" style="width: 40px; height: 20px">Saved</p>',
      '.notice { width: 10px }',
    )

    expect(getPlaygroundContextualProperties(project, entry)).toContain('height')

    const report = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(report.ranking.status).toBe('established')
    expect(report.ranking.leading?.kind).toBe('inline')
    expect(report.ranking.leading?.declaration.value).toBe('40px')

    const target = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: 'Inline style',
        value: '40px',
        kind: 'leading',
        source: expect.objectContaining({
          documentUri: 'playground:///index.html',
        }),
      }),
      expect.objectContaining({
        value: '10px',
        kind: 'lower',
        reason: 'Overridden by inline style',
      }),
    ])
  })

  it('presents established color inheritance across authored files', async () => {
    const { project, entry } = await analyze(
      '<article><p class="notice">Saved</p></article>',
      'article { color: green }',
    )

    const report = inspectPlaygroundContextualProperty(project, entry, 'color')

    expect(report.inheritance.map(({ reason }) => reason)).toEqual([
      'default-inheritance',
      'authored-declaration',
    ])

    const target = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)
    const property = target?.properties.find(({ name }) => name === 'color')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        value: 'green',
        kind: 'leading',
        reason: 'Inherited from article',
      }),
    ])
  })
})
