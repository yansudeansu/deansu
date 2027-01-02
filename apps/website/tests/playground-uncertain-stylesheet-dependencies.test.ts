import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  getPlaygroundFiles,
  setPlaygroundApplicationEntry,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

function startup(dependency: string) {
  return `import { createRoot } from 'react-dom/client'
import './base.css'
import { Meter } from './meter'
${dependency}
createRoot(document.getElementById('root')!).render(<Meter />)`
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  const files = [
    ['launch.tsx', startup("import './other.css'")],
    ['meter.tsx', 'export function Meter() { return <aside className="gauge">Meter</aside> }'],
    ['base.css', '.gauge { width: 17px; }'],
    ['other.css', '.gauge { width: 35px; }'],
    ['additional-module.ts', "import './other.css'"],
  ] as const

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  return workspace
}

function editDependency(workspace: PlaygroundWorkspace, dependency: string) {
  const file = getPlaygroundFiles(workspace).find(({ name }) => name === 'launch.tsx')

  if (!file) {
    throw new Error('Expected authored application entry')
  }

  return updatePlaygroundFile(workspace, file.id, startup(dependency))
}

function createSession() {
  const analyzer = createPlaygroundAnalyzer({
    moduleStylesheetProfile: 'retained-static-imports',
  })

  return async (workspace: PlaygroundWorkspace) => {
    const update = await analyzer.analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const project = update.result

    expect(project.applications).toHaveLength(1)
    expect(project.applicationEntryUri).toBe('playground:///launch.tsx')

    const entry = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'aside',
    )

    if (!entry) {
      throw new Error('Expected authored Meter element')
    }

    return {
      association: entry.association,
      ranking: inspectPlaygroundContextualProperty(project, entry, 'width').ranking,
    }
  }
}

describe('Independent uncertain stylesheet dependency regressions', () => {
  it.each([
    "import { type Flags } from './other.css'",
    "await import('./other.css')",
    "await import('./additional-module.ts')",
  ])('preserves independently decisive specificity: %s', async (dependency) => {
    let workspace = createWorkspace()

    const base = getPlaygroundFiles(workspace).find(({ name }) => name === 'base.css')

    if (!base) throw new Error('Expected base stylesheet')

    workspace = updatePlaygroundFile(workspace, base.id, 'aside.gauge { width: 17px; }')

    const result = await createSession()(editDependency(workspace, dependency))

    expect(result.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)
    expect(result.ranking.orderEstablished).toBe(false)
    expect(result.ranking.status).toBe('established')
    expect(result.ranking.leading?.declaration.value.trim()).toBe('17px')
  })

  it.each([
    "import { type Flags } from './other.css'",
    "await import('./other.css')",
    "await import('./additional-module.ts')",
  ])('does not establish an uncertain higher-specificity declaration: %s', async (dependency) => {
    let workspace = createWorkspace()

    const other = getPlaygroundFiles(workspace).find(({ name }) => name === 'other.css')

    if (!other) throw new Error('Expected additional stylesheet')

    workspace = updatePlaygroundFile(workspace, other.id, 'aside.gauge { width: 35px; }')

    const result = await createSession()(editDependency(workspace, dependency))

    expect(result.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)
    expect(result.ranking.orderEstablished).toBe(false)
    expect(result.ranking.status).toBe('uncertain')
  })

  it.each([
    ['computed request', 'await import(path)', ''],
    ['computed template', 'await import(`./themes/${name}.css`)', ''],
    ['unresolved literal module', "await import('./missing.ts')", ''],
    ['unresolved literal stylesheet', "await import('./missing.css')", ''],
    [
      'computed request in a dynamic module',
      "await import('./additional-module.ts')",
      'await import(path)',
    ],
    [
      'unresolved dependency in a dynamic module',
      "await import('./additional-module.ts')",
      "import './missing.ts'",
    ],
  ])('does not establish an overall winner for %s', async (_description, dependency, nested) => {
    const analyze = createSession()
    let workspace = createWorkspace()

    const base = getPlaygroundFiles(workspace).find(({ name }) => name === 'base.css')
    const additional = getPlaygroundFiles(workspace).find(
      ({ name }) => name === 'additional-module.ts',
    )

    if (!base || !additional) throw new Error('Expected authored dependency fixtures')

    workspace = updatePlaygroundFile(workspace, base.id, 'aside.gauge { width: 17px; }')

    if (nested !== '') {
      workspace = updatePlaygroundFile(
        workspace,
        additional.id,
        ["import './other.css'", nested].join('\n'),
      )
    }

    const baseline = await analyze(workspace)

    expect(baseline.ranking.status).toBe('established')

    const edited = editDependency(workspace, dependency)
    const result = await analyze(edited)

    expect(result.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)
    expect(result.ranking.orderEstablished).toBe(false)
    expect(result.ranking.status).toBe('uncertain')

    const baseOccurrence = result.association.occurrences.find(
      ({ resource }) => 'specifier' in resource && resource.specifier === './base.css',
    )

    expect(baseOccurrence?.association).toBe('established')
    expect(baseOccurrence?.moduleInclusionEstablished).toBe(true)
    expect(baseOccurrence?.moduleSequenceIndex).toBeUndefined()

    const recovered = await analyze(editDependency(edited, ''))

    expect(recovered.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(recovered.ranking.status).toBe('established')
    expect(recovered.ranking.orderEstablished).toBe(true)
    expect(recovered.ranking.leading?.declaration.value.trim()).toBe('17px')
  })

  it.each([
    "import { type Flags } from './other.css'",
    "await import('./other.css')",
    "await import('./additional-module.ts')",
    'await import(path)',
    "await import('./missing.ts')",
  ])('isolates uncertain dependencies between applications: %s', async (dependency) => {
    let workspace = createWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'admin.tsx',
      [
        "import { createRoot } from 'react-dom/client'",
        "import './admin.css'",
        "import { Meter } from './meter'",
        'createRoot(document.getElementById("admin")!).render(<Meter />)',
      ].join('\n'),
    )

    workspace = addPlaygroundFile(workspace, null, 'admin.css', '.gauge { width: 51px; }')

    const launch = getPlaygroundFiles(workspace).find(({ name }) => name === 'launch.tsx')
    const admin = getPlaygroundFiles(workspace).find(({ name }) => name === 'admin.tsx')

    if (!launch || !admin) throw new Error('Expected independent application entries')

    const analyzer = createPlaygroundAnalyzer({
      moduleStylesheetProfile: 'retained-static-imports',
    })

    async function inspect(current: PlaygroundWorkspace, entryId: number, entryUri: string) {
      const update = await analyzer.analyze(
        setPlaygroundApplicationEntry(current, entryId, 'retained-static-imports'),
      )

      if (update.kind !== 'updated') throw new Error('Expected completed application analysis')

      const project = update.result

      expect(project.applications).toHaveLength(2)
      expect(project.applicationEntryUri).toBe(entryUri)

      const entry = collectPlaygroundContextualTargets(project).find(
        ({ target }) => target.element.tagName === 'aside',
      )

      if (!entry) throw new Error('Expected shared Meter element')

      expect(entry.association.applicationEntryUri).toBe(entryUri)

      return {
        association: entry.association,
        ranking: inspectPlaygroundContextualProperty(project, entry, 'width').ranking,
      }
    }

    const launchUri = 'playground:///launch.tsx'
    const adminUri = 'playground:///admin.tsx'

    function expectAdmin(result: Awaited<ReturnType<typeof inspect>>) {
      expect(result.association.moduleStylesheetOrder?.limitations).toEqual([])
      expect(result.association.moduleStylesheetProfile).toBe('retained-static-imports')
      expect(result.ranking.status).toBe('established')
      expect(result.ranking.orderEstablished).toBe(true)
      expect(result.ranking.leading?.declaration.value.trim()).toBe('51px')

      const sources = result.association.occurrences.flatMap(({ occurrence }) =>
        occurrence.analysis.result.rules.map(({ location }) => location.uri),
      )

      expect(sources).toContain('playground:///admin.css')
      expect(sources).not.toContain('playground:///base.css')
      expect(sources).not.toContain('playground:///other.css')
    }

    const baseline = await inspect(workspace, launch.id, launchUri)

    expect(baseline.ranking.status).toBe('established')
    expect(baseline.ranking.leading?.declaration.value.trim()).toBe('35px')

    const edited = editDependency(workspace, dependency)
    const uncertain = await inspect(edited, launch.id, launchUri)

    expect(uncertain.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)
    expect(uncertain.ranking.status).toBe('uncertain')
    expect(uncertain.ranking.orderEstablished).toBe(false)

    const independent = await inspect(edited, admin.id, adminUri)
    expectAdmin(independent)

    const switchedBack = await inspect(edited, launch.id, launchUri)

    expect(switchedBack.ranking.status).toBe('uncertain')
    expect(switchedBack.association.moduleStylesheetOrder?.limitations).toEqual(
      uncertain.association.moduleStylesheetOrder?.limitations,
    )

    const removed = editDependency(edited, '')
    const recovered = await inspect(removed, launch.id, launchUri)

    expect(recovered.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(recovered.ranking.status).toBe('established')
    expect(recovered.ranking.orderEstablished).toBe(true)
    expect(recovered.ranking.leading?.declaration.value.trim()).toBe('17px')

    expectAdmin(await inspect(removed, admin.id, adminUri))

    const restored = editDependency(removed, dependency)
    const uncertainAgain = await inspect(restored, launch.id, launchUri)

    expect(uncertainAgain.ranking.status).toBe('uncertain')
    expect(uncertainAgain.ranking.orderEstablished).toBe(false)

    expectAdmin(await inspect(restored, admin.id, adminUri))

    // Later edits and context switches must not mutate earlier evidence.
    expect(baseline.ranking.status).toBe('established')
    expect(baseline.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(uncertain.ranking.status).toBe('uncertain')
    expect(uncertain.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)
    expectAdmin(independent)
  })

  it('does not invalidate static order for a resolved stylesheet-free dynamic module', async () => {
    const analyze = createSession()
    const workspace = addPlaygroundFile(
      createWorkspace(),
      null,
      'utility.ts',
      'export const value = 42',
    )

    const result = await analyze(editDependency(workspace, "await import('./utility.ts')"))

    expect(result.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(result.association.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(result.ranking.status).toBe('established')
    expect(result.ranking.orderEstablished).toBe(true)
    expect(result.ranking.leading?.declaration.value.trim()).toBe('17px')
  })

  it('does not mistake a compilation-dependent module path for independent static inclusion', async () => {
    const analyze = createSession()
    const workspace = createWorkspace()

    const dependency = [
      "import { type Flags } from './additional-module.ts'",
      "await import('./additional-module.ts')",
    ].join('\n')

    const result = await analyze(editDependency(workspace, dependency))

    expect(result.association.moduleStylesheetOrder?.limitations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reason: 'type-specifier-dependent',
          ownerUri: 'playground:///launch.tsx',
          reference: expect.objectContaining({
            specifier: './additional-module.ts',
            dependencyKind: 'type-specifier-dependent',
          }),
        }),
        expect.objectContaining({
          reason: 'dynamic-dependency',
          ownerUri: 'playground:///launch.tsx',
          reference: expect.objectContaining({
            specifier: './additional-module.ts',
            dependencyKind: 'dynamic',
          }),
        }),
      ]),
    )

    expect(result.ranking.status).toBe('uncertain')
    expect(result.ranking.orderEstablished).toBe(false)
    expect(result.association.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not retain redundant dynamic uncertainty when an independent static path exists', async () => {
    const analyze = createSession()
    const workspace = createWorkspace()

    const dependency = [
      "import { type Flags } from './additional-module.ts'",
      "await import('./additional-module.ts')",
      "import './additional-module.ts'",
    ].join('\n')

    const result = await analyze(editDependency(workspace, dependency))

    const limitations = result.association.moduleStylesheetOrder?.limitations

    expect(limitations).toBeDefined()

    expect(limitations).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ reason: 'dynamic-dependency' })]),
    )

    expect(limitations).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: 'incomplete-dynamic-dependency' }),
      ]),
    )
  })

  it('preserves an independently supported static path to a dynamically requested module', async () => {
    const analyze = createSession()
    const workspace = createWorkspace()

    const result = await analyze(
      editDependency(
        workspace,
        "await import('./additional-module.ts'); import './additional-module.ts'",
      ),
    )

    expect(result.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(result.association.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(result.ranking.status).toBe('established')
    expect(result.ranking.orderEstablished).toBe(true)
    expect(result.ranking.leading?.declaration.value.trim()).toBe('35px')
  })

  it.each(["import './other.css'", "import { type Flags, value } from './other.css'"])(
    'preserves ordinary retained stylesheet requests: %s',
    async (dependency) => {
      const result = await createSession()(editDependency(createWorkspace(), dependency))

      expect(result.association.moduleStylesheetOrder?.limitations).toEqual([])
      expect(result.ranking.status).toBe('established')
      expect(result.ranking.orderEstablished).toBe(true)
      expect(result.ranking.leading?.declaration.value.trim()).toBe('35px')
    },
  )

  it('excludes declaration-level type-only stylesheet imports', async () => {
    const result = await createSession()(
      editDependency(createWorkspace(), "import type { Flags } from './other.css'"),
    )

    expect(result.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(result.ranking.status).toBe('established')
    expect(result.ranking.orderEstablished).toBe(true)
    expect(result.ranking.leading?.declaration.value.trim()).toBe('17px')
  })

  it.each([
    {
      finding: 'F-01: compilation-dependent stylesheet import',
      dependency: "import { type Flags } from './other.css'",
    },
    {
      finding: 'F-02: direct dynamic stylesheet import',
      dependency: "await import('./other.css')",
    },
    {
      finding: 'F-02: indirect dynamic stylesheet import',
      dependency: "await import('./additional-module.ts')",
    },
  ])('$finding', async ({ dependency }) => {
    const analyze = createSession()
    const workspace = createWorkspace()

    const baseline = await analyze(workspace)

    expect(baseline.ranking.status).toBe('established')
    expect(baseline.ranking.orderEstablished).toBe(true)
    expect(baseline.ranking.leading?.declaration.value.trim()).toBe('35px')

    const edited = editDependency(workspace, dependency)
    const uncertain = await analyze(edited)

    expect(uncertain.ranking.status).toBe('uncertain')
    expect(uncertain.ranking.orderEstablished).toBe(false)
    expect(uncertain.association.moduleStylesheetProfile).toBeUndefined()
    expect(uncertain.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)

    if (dependency === "import { type Flags } from './other.css'") {
      const order = uncertain.association.moduleStylesheetOrder

      expect(order?.limitations).toEqual([
        expect.objectContaining({
          reason: 'type-specifier-dependent',
          ownerUri: 'playground:///launch.tsx',
          reference: expect.objectContaining({
            dependencyKind: 'type-specifier-dependent',
            specifier: './other.css',
            location: expect.objectContaining({
              uri: 'playground:///launch.tsx',
            }),
            specifierLocation: expect.objectContaining({
              uri: 'playground:///launch.tsx',
            }),
          }),
        }),
      ])

      expect(
        uncertain.association.occurrences.map(({ resource }) =>
          'specifier' in resource ? resource.specifier : undefined,
        ),
      ).toEqual(expect.arrayContaining(['./base.css', './other.css']))

      expect(
        uncertain.association.occurrences.every(
          ({ moduleSequenceIndex }) => moduleSequenceIndex === undefined,
        ),
      ).toBe(true)
    }

    const baseOccurrence = uncertain.association.occurrences.find(
      ({ resource }) => 'specifier' in resource && resource.specifier === './base.css',
    )
    const otherOccurrence = uncertain.association.occurrences.find(
      ({ resource }) => 'specifier' in resource && resource.specifier === './other.css',
    )

    expect(baseOccurrence?.association).toBe('established')
    expect(baseOccurrence?.moduleInclusionEstablished).toBe(true)
    expect(baseOccurrence?.moduleSequenceIndex).toBeUndefined()

    expect(otherOccurrence?.association).toBe('uncertain')
    expect(otherOccurrence?.moduleInclusionEstablished).toBeUndefined()
    expect(otherOccurrence?.moduleSequenceIndex).toBeUndefined()

    const removed = editDependency(edited, '')
    const recovered = await analyze(removed)

    expect(recovered.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(recovered.association.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(recovered.ranking.status).toBe('established')
    expect(recovered.ranking.orderEstablished).toBe(true)
    expect(recovered.ranking.leading?.declaration.value.trim()).toBe('17px')

    const restored = await analyze(editDependency(removed, "import './other.css'"))

    expect(restored.association.moduleStylesheetOrder?.limitations).toEqual([])
    expect(restored.association.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(restored.ranking.status).toBe('established')
    expect(restored.ranking.orderEstablished).toBe(true)
    expect(restored.ranking.leading?.declaration.value.trim()).toBe('35px')
  })
})
