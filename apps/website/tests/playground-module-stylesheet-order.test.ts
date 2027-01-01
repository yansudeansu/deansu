import { getProjectModuleStylesheetOrder } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  setPlaygroundApplicationEntry,
} from '../src/playground/workspace.js'

async function analyzeFiles(files: readonly (readonly [string, string])[]) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  workspace = setPlaygroundApplicationEntry(workspace, 1)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  return update.result
}

function stylesheetNames(order: ReturnType<typeof getProjectModuleStylesheetOrder>) {
  return order.occurrences.map(({ occurrence }) =>
    occurrence.analysis.result.rules[0]?.location.uri.replace('playground:///', ''),
  )
}

describe('Authored module stylesheet order', () => {
  it.each([
    {
      first: 'base.css',
      last: 'overrides.css',
      expected: ['tokens.css', 'base.css', 'card.css', 'shared.css', 'overrides.css'],
    },
    {
      first: 'overrides.css',
      last: 'base.css',
      expected: ['overrides.css', 'card.css', 'shared.css', 'tokens.css', 'base.css'],
    },
  ])(
    'interleaves nested dependencies between $first and $last',
    async ({ first, last, expected }) => {
      const project = await analyzeFiles([
        [
          'App.tsx',
          `import './${first}'
import Card from './Card'
import './Shared'
import './${last}'
export default function App() { return <Card /> }`,
        ],
        [
          'Card.tsx',
          `import './card.css'
import './Shared'
export default function Card() { return <article className="card">Card</article> }`,
        ],
        ['Shared.tsx', "import './shared.css'"],
        ['Other.tsx', "import './other.css'"],
        ['base.css', "@import './tokens.css'; .card { color: red; }"],
        ['tokens.css', ':root { --color: red; }'],
        ['card.css', '.card { color: blue; }'],
        ['shared.css', '.card { padding: 1rem; }'],
        ['overrides.css', '.card { color: green; }'],
        ['other.css', '.card { color: purple; }'],
      ])

      const order = getProjectModuleStylesheetOrder(project, 'playground:///App.tsx')

      expect(stylesheetNames(order)).toEqual(expected)
      expect(order.unplaced).toEqual([])
      expect(order.limitations).toEqual([])

      const article = collectPlaygroundContextualTargets(project).find(
        ({ target }) => target.element.tagName === 'article',
      )

      expect(article?.association.moduleStylesheetOrder).toEqual(order)
    },
  )

  it('preserves repeated authored stylesheet requests without assuming repeated insertion', async () => {
    const project = await analyzeFiles([
      [
        'App.tsx',
        `import './global.css'
import Card from './Card'
export default function App() { return <Card /> }`,
      ],
      [
        'Card.tsx',
        `import './global.css'
export default function Card() { return <article /> }`,
      ],
      ['global.css', 'article { color: red; }'],
    ])

    const order = getProjectModuleStylesheetOrder(project, 'playground:///App.tsx')

    expect(stylesheetNames(order)).toEqual(['global.css', 'global.css'])
    expect(order.occurrences.map(({ ownerUri }) => ownerUri)).toEqual([
      'playground:///App.tsx',
      'playground:///Card.tsx',
    ])

    expect(order.limitations.map(({ reason }) => reason)).toContain('repeated-stylesheet-request')
  })

  it('retains explicit limitations for cycles, missing modules and type-dependent requests', async () => {
    const project = await analyzeFiles([
      [
        'App.tsx',
        `import './Child'
import './Missing'
import { type Model } from './Types'
export default function App() { return <article /> }`,
      ],
      ['Child.tsx', "import './App'\nimport './child.css'"],
      ['Types.tsx', "import './types.css'\nexport type Model = string"],
      ['child.css', 'article { color: blue; }'],
      ['types.css', 'article { color: green; }'],
    ])

    const order = getProjectModuleStylesheetOrder(project, 'playground:///App.tsx')

    expect(stylesheetNames(order)).toEqual(['child.css', 'types.css'])
    expect(order.limitations.map(({ reason }) => reason)).toEqual(
      expect.arrayContaining([
        'module-cycle',
        'unresolved-module-reference',
        'type-specifier-dependent',
      ]),
    )
  })

  it('retains framework-generated stylesheet roots separately from static module imports', async () => {
    const update = await createPlaygroundAnalyzer().analyze(await loadPlaygroundExample('vue'))

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const order = getProjectModuleStylesheetOrder(update.result, 'playground:///src/App.vue')

    expect(stylesheetNames(order)).toEqual(['styles/tokens.css', 'styles/global.css'])

    expect(order.unplaced.some(({ occurrence }) => occurrence.kind === 'embedded')).toBe(true)

    expect(order.limitations.map(({ reason }) => reason)).toContain('unplaced-stylesheet-root')
  })
})
