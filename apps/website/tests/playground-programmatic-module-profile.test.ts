import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { createCardExample } from '../src/playground/card-example.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  getPlaygroundFiles,
  removePlaygroundItem,
  renamePlaygroundItem,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

const profile = 'retained-static-imports'

function startup(first = 'base.css', last = 'overrides.css') {
  return `import { createRoot } from 'react-dom/client'
import './${first}'
import Card from './Card'
import './${last}'
createRoot(document.getElementById('root')!).render(<Card />)`
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  const files = [
    ['launch.tsx', startup()],
    [
      'Card.tsx',
      'export default function Card() { return <article className="card">Card</article> }',
    ],
    ['base.css', '.card { width: 200px; }'],
    ['overrides.css', '.card { width: 300px; }'],
  ] as const

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  return workspace
}

function fileId(workspace: PlaygroundWorkspace, name: string): number {
  const file = getPlaygroundFiles(workspace).find((file) => file.name === name)

  if (!file) {
    throw new Error(`Expected workspace file: ${name}`)
  }

  return file.id
}

function createAnalysisSession(configured = true) {
  const analyzer = createPlaygroundAnalyzer(configured ? { moduleStylesheetProfile: profile } : {})

  return async (workspace: PlaygroundWorkspace) => {
    const update = await analyzer.analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    return update.result
  }
}

type Analysis = Awaited<ReturnType<ReturnType<typeof createAnalysisSession>>>

function inspectWidth(project: Analysis) {
  const entry = collectPlaygroundContextualTargets(project).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored Card article')
  }

  return {
    entry,
    ranking: inspectPlaygroundContextualProperty(project, entry, 'width').ranking,
  }
}

describe('Independent programmatic module stylesheet profiles', () => {
  it('establishes priority in an ordinary workspace without example metadata', async () => {
    const workspace = createWorkspace()
    const project = await createAnalysisSession()(workspace)

    expect(workspace.applicationEntryId).toBeUndefined()
    expect(workspace.moduleStylesheetProfile).toBeUndefined()
    expect(project.applications).toHaveLength(1)
    expect(project.applicationEntryUri).toBe('playground:///launch.tsx')
    expect(project.moduleStylesheetProfile).toBe(profile)

    const { entry, ranking } = inspectWidth(project)

    expect(entry.association.moduleStylesheetProfile).toBe(profile)
    expect(ranking.status).toBe('established')
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.leading?.declaration.value.trim()).toBe('300px')
    expect(ranking.lowerPriority[0]?.reason).toBe('source-order')

    const presented = presentPlaygroundCascade(project).find(({ id }) => id === entry.id)

    expect(presented?.notices).toContainEqual({
      id: profile,
      title: 'Assumed static import order',
      description:
        'Priority assumes authored stylesheet imports are retained in their original order. Actual runtime order may differ.',
    })
  })

  it('preserves application discovery without establishing an implicit profile', async () => {
    const workspace = createWorkspace()
    const configured = await createAnalysisSession()(workspace)
    const unconfigured = await createAnalysisSession(false)(workspace)

    expect(unconfigured.applications).toEqual(configured.applications)
    expect(unconfigured.applicationContextId).toBe(configured.applicationContextId)
    expect(unconfigured.moduleStylesheetProfile).toBeUndefined()

    const { entry, ranking } = inspectWidth(unconfigured)

    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(ranking.status).toBe('uncertain')
    expect(ranking.orderEstablished).toBe(false)
  })

  it('refreshes stylesheet priority throughout incremental workspace changes', async () => {
    const analyze = createAnalysisSession()
    const workspace = createWorkspace()
    const launchId = fileId(workspace, 'launch.tsx')
    const baseId = fileId(workspace, 'base.css')

    function expectEstablished(project: Analysis, value: string) {
      const { entry, ranking } = inspectWidth(project)

      expect(entry.association.moduleStylesheetProfile).toBe(profile)
      expect(ranking.status).toBe('established')
      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.leading?.declaration.value.trim()).toBe(value)
      expect(ranking.lowerPriority[0]?.reason).toBe('source-order')
    }

    function expectIncomplete(project: Analysis) {
      const { entry, ranking } = inspectWidth(project)

      expect(project.moduleStylesheetProfile).toBe(profile)
      expect(entry.association.moduleStylesheetProfile).toBeUndefined()
      expect(ranking.status).toBe('uncertain')
      expect(ranking.orderEstablished).toBe(false)
      expect(
        entry.association.occurrences.every(
          ({ moduleSequenceIndex }) => moduleSequenceIndex === undefined,
        ),
      ).toBe(true)
    }

    function stylesheetSources(project: Analysis) {
      return inspectWidth(project).entry.association.occurrences.flatMap(({ occurrence }) =>
        occurrence.analysis.result.rules.map(({ location }) => location.uri),
      )
    }

    const initial = await analyze(workspace)
    expectEstablished(initial, '300px')

    const reversed = updatePlaygroundFile(workspace, launchId, startup('overrides.css', 'base.css'))
    const reordered = await analyze(reversed)
    expectEstablished(reordered, '200px')

    const renamed = renamePlaygroundItem(reversed, baseId, 'foundation.css')
    const unresolved = await analyze(renamed)
    expectIncomplete(unresolved)
    expect(stylesheetSources(unresolved)).toEqual(['playground:///overrides.css'])

    const repaired = updatePlaygroundFile(
      renamed,
      launchId,
      startup('overrides.css', 'foundation.css'),
    )
    const resolved = await analyze(repaired)
    expectEstablished(resolved, '200px')
    expect(stylesheetSources(resolved).sort()).toEqual([
      'playground:///foundation.css',
      'playground:///overrides.css',
    ])

    const removed = removePlaygroundItem(repaired, baseId)
    const incomplete = await analyze(removed)
    expectIncomplete(incomplete)
    expect(stylesheetSources(incomplete)).toEqual(['playground:///overrides.css'])

    const restored = addPlaygroundFile(removed, null, 'foundation.css', '.card { width: 200px; }')
    const recovered = await analyze(restored)
    expectEstablished(recovered, '200px')
    expect(stylesheetSources(recovered).sort()).toEqual([
      'playground:///foundation.css',
      'playground:///overrides.css',
    ])

    // Later workspace mutations must not alter earlier cascade snapshots.
    expectEstablished(initial, '300px')
    expectEstablished(reordered, '200px')
    expectIncomplete(unresolved)
    expectEstablished(resolved, '200px')
    expectIncomplete(incomplete)
    expect(stylesheetSources(initial).sort()).toEqual([
      'playground:///base.css',
      'playground:///overrides.css',
    ])
  })

  it('withdraws and restores the assumption independently of workspace state', async () => {
    const workspace = createWorkspace()
    const analyze = createAnalysisSession()
    const original = await analyze(workspace)
    const unprofiled = await createAnalysisSession(false)(workspace)

    expect(unprofiled.applicationContextId).toBe(original.applicationContextId)
    expect(unprofiled.moduleStylesheetProfile).toBeUndefined()
    expect(inspectWidth(unprofiled).ranking.status).toBe('uncertain')
    expect(inspectWidth(unprofiled).ranking.orderEstablished).toBe(false)

    const restored = await analyze(workspace)

    expect(restored.applicationContextId).toBe(original.applicationContextId)
    expect(inspectWidth(restored).ranking.status).toBe('established')
    expect(workspace.applicationEntryId).toBeUndefined()
    expect(workspace.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not resolve ambiguous application identities through an assumption', async () => {
    const workspace = addPlaygroundFile(createWorkspace(), null, 'another-launch.tsx', startup())

    const project = await createAnalysisSession()(workspace)

    expect(project.applications).toHaveLength(2)
    expect(project.applicationContextId).toBeUndefined()
    expect(project.applicationEntryUri).toBeUndefined()
    expect(project.moduleStylesheetProfile).toBeUndefined()
  })

  it('preserves unresolved dependency limitations despite a valid profile', async () => {
    const workspace = createWorkspace()
    const edited = updatePlaygroundFile(
      workspace,
      fileId(workspace, 'launch.tsx'),
      "import './Missing'\n" + startup(),
    )

    const project = await createAnalysisSession()(edited)

    expect(project.moduleStylesheetProfile).toBe(profile)

    const { entry, ranking } = inspectWidth(project)

    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
  })

  it('withdraws the assumption when authored bootstrap evidence disappears', async () => {
    const analyze = createAnalysisSession()
    const workspace = createWorkspace()
    const original = await analyze(workspace)

    expect(original.moduleStylesheetProfile).toBe(profile)

    const id = fileId(workspace, 'launch.tsx')
    const edited = updatePlaygroundFile(workspace, id, "import Card from './Card'")

    const result = await analyze(edited)

    expect(result.applications).toHaveLength(0)
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()

    const restored = await analyze(updatePlaygroundFile(edited, id, startup()))

    expect(restored.applications).toHaveLength(1)
    expect(restored.moduleStylesheetProfile).toBe(profile)
    expect(inspectWidth(restored).ranking.status).toBe('established')
  })

  it('preserves uncertainty after removing a required stylesheet', async () => {
    const analyze = createAnalysisSession()
    const workspace = createWorkspace()

    expect(inspectWidth(await analyze(workspace)).ranking.status).toBe('established')

    const edited = removePlaygroundItem(workspace, fileId(workspace, 'overrides.css'))

    const result = await analyze(edited)
    const { entry, ranking } = inspectWidth(result)

    expect(result.moduleStylesheetProfile).toBe(profile)
    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(ranking.orderEstablished).toBe(false)
  })
})

describe('Shipped example programmatic assumptions', () => {
  it('uses the same programmatic mechanism without configuration files', async () => {
    const workspace = createCardExample('react')
    const project = await createAnalysisSession()(workspace)
    const unprofiled = await createAnalysisSession(false)(workspace)

    expect(workspace.moduleStylesheetProfile).toBeUndefined()
    expect(project.applications).toHaveLength(1)
    expect(project.applicationContextId).toBeDefined()
    expect(project.moduleStylesheetProfile).toBe(profile)

    expect(getPlaygroundFiles(workspace).some(({ name }) => name.endsWith('.json'))).toBe(false)

    expect(
      collectPlaygroundContextualTargets(project).some(
        ({ association }) => association.moduleStylesheetProfile === profile,
      ),
    ).toBe(true)

    expect(unprofiled.applications).toEqual(project.applications)
    expect(unprofiled.applicationContextId).toBe(project.applicationContextId)
    expect(unprofiled.moduleStylesheetProfile).toBeUndefined()

    expect(
      collectPlaygroundContextualTargets(unprofiled).every(
        ({ association }) => association.moduleStylesheetProfile === undefined,
      ),
    ).toBe(true)
  })
})
