import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

const options = {
  moduleStylesheetProfile: 'retained-static-imports',
  applicationEntryUri: 'playground:///App.tsx',
} as const

async function analyzeFiles(files: readonly (readonly [string, string])[]) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Retained static module stylesheet profile', () => {
  it.each([
    {
      first: 'base.css',
      last: 'overrides.css',
      winner: '300px',
      loser: '200px',
    },
    {
      first: 'overrides.css',
      last: 'base.css',
      winner: '200px',
      loser: '300px',
    },
  ])(
    'establishes source-order priority when $last is imported last',
    async ({ first, last, winner, loser }) => {
      const project = await analyzeFiles([
        [
          'App.tsx',
          `import './${first}'
import Card from './Card'
import './${last}'
export default function App() { return <Card /> }`,
        ],
        [
          'Card.tsx',
          `export default function Card() {
  return <article className="card">Card</article>
}`,
        ],
        ['base.css', '.card { width: 200px; }'],
        ['overrides.css', '.card { width: 300px; }'],
      ])

      const entry = collectPlaygroundContextualTargets(project, options).find(
        ({ target }) => target.element.tagName === 'article',
      )

      if (!entry) {
        throw new Error('Expected authored Card article')
      }

      expect(entry.association.moduleStylesheetProfile).toBe('retained-static-imports')

      const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'width')

      expect(ranking.status).toBe('established')
      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.leading?.declaration.value.trim()).toBe(winner)
      expect(ranking.lowerPriority).toHaveLength(1)
      expect(ranking.lowerPriority[0]?.reason).toBe('source-order')
      expect(ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe(loser)

      const presented = presentPlaygroundCascade(project, options).find(({ id }) => id === entry.id)
      const property = presented?.properties.find(({ name }) => name === 'width')

      expect(property?.declarations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ value: winner, kind: 'leading' }),
          expect.objectContaining({ value: loser, kind: 'lower' }),
        ]),
      )

      expect(presented?.notices?.map(({ id }) => id)).toEqual(['retained-static-imports'])

      const unprofiled = collectPlaygroundContextualTargets(project).find(
        ({ target }) => target.element.tagName === 'article',
      )

      if (!unprofiled) {
        throw new Error('Expected unprofiled article')
      }

      expect(inspectPlaygroundContextualProperty(project, unprofiled, 'width').ranking.status).toBe(
        'uncertain',
      )
    },
  )

  it('establishes the ordinary React Card example color ranking', async () => {
    const update = await createPlaygroundAnalyzer({
      moduleStylesheetProfile: 'retained-static-imports',
    }).analyze(await loadPlaygroundExample('react'))

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const project = update.result

    expect(project.moduleStylesheetProfile).toBe('retained-static-imports')

    const entry = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'article',
    )

    if (!entry) {
      throw new Error('Expected authored article')
    }

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'color')

    expect(ranking.status).toBe('established')
    expect(ranking.leading?.declaration.value.trim()).toBe('#2457a6')
    expect(ranking.lowerPriority[0]?.reason).toBe('specificity')
    expect(ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('#222')

    const presentation = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)
    const color = presentation?.properties.find(({ name }) => name === 'color')

    expect(presentation?.properties).toBeDefined()

    expect(
      presentation?.properties
        .flatMap(({ declarations }) => declarations)
        .some(({ context }) => context?.includes('stylesheet inclusion uncertain')),
    ).toBe(false)

    const background = presentation?.properties.find(({ name }) => name === 'background-color')

    expect(color?.details).toHaveLength(1)
    expect(color?.details?.[0]).toContain('specificity')

    expect(background?.status).toBe('Conditional')
    expect(background?.details).toHaveLength(1)
    expect(background?.details?.[0]).toContain('source order')

    expect(color?.references?.length).toBeGreaterThan(0)
    expect(background?.references?.length).toBeGreaterThan(0)

    expect(background?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'white', reason: 'Base declaration' }),
        expect.objectContaining({
          value: '#f5f5f5',
          reason: 'Conditional',
          context: 'Authored condition',
        }),
      ]),
    )

    expect(color?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: '#2457a6', kind: 'leading' }),
        expect.objectContaining({ value: '#222', kind: 'lower' }),
      ]),
    )
  })

  it('does not establish the profile when a local dependency is unresolved', async () => {
    const project = await analyzeFiles([
      [
        'App.tsx',
        `import './Missing'
import './card.css'
export default function App() { return <article className="card" /> }`,
      ],
      ['card.css', '.card { width: 200px; }'],
    ])

    const entry = collectPlaygroundContextualTargets(project, options).find(
      ({ target }) => target.element.tagName === 'article',
    )

    if (!entry) {
      throw new Error('Expected authored article')
    }

    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(
      inspectPlaygroundContextualProperty(project, entry, 'width').ranking.orderEstablished,
    ).toBe(false)
  })

  it('does not invent insertion order for framework-generated styles', async () => {
    const update = await createPlaygroundAnalyzer().analyze(await loadPlaygroundExample('vue'))

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const project = update.result

    const entry = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///src/App.vue',
      moduleStylesheetProfile: 'retained-static-imports',
    }).find(({ target }) => target.element.tagName === 'article')

    if (!entry) {
      throw new Error('Expected authored article')
    }

    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(
      inspectPlaygroundContextualProperty(project, entry, 'color').ranking.orderEstablished,
    ).toBe(false)
  })
})
