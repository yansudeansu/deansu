import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer, type PlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  renamePlaygroundItem,
  createPlaygroundWorkspace,
  setPlaygroundApplicationEntry,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

const root = 'playground:///'
const launchUri = root + 'Launch.tsx'
const firstUri = root + 'First.html'
const secondUri = root + 'Second.html'

const bootstrap = `
import { createRoot } from 'react-dom/client'
import Product from './Product'
import './palette.css'

createRoot(container).render(<Product />)
`

const secondOperation = `
createRoot(otherContainer).render(<Product />)
`

const product = `
export default function Product() {
  return <article className="product">Product</article>
}
`

function host(color: string, script = './Launch.tsx') {
  return `<!doctype html>
<html>
<head>
  <title>Application</title>
  <style>.product { color: ${color}; }</style>
  <script type="module" src="${script}"></script>
</head>
<body><main id="app">Host</main></body>
</html>`
}

function workspaceWith(files: readonly (readonly [string, string])[]) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  return workspace
}

function applicationWorkspace(
  hosts: readonly (readonly [string, string])[] = [],
  content = bootstrap,
) {
  return workspaceWith([
    ['Launch.tsx', content],
    ['Product.tsx', product],
    ['palette.css', '.product { color: purple; }'],
    ...hosts,
  ])
}

async function analyze(
  workspace: PlaygroundWorkspace,
  analyzer: PlaygroundAnalyzer = createPlaygroundAnalyzer(),
) {
  const update = await analyzer.analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  return update.result
}

type Result = Awaited<ReturnType<typeof analyze>>

function applicationForHost(result: Result, uri: string) {
  const applications = result.applications?.filter(({ host }) => host?.location.uri === uri)

  expect(applications).toHaveLength(1)

  const application = applications?.[0]

  if (!application) {
    throw new Error('Expected one hosted application')
  }

  return application
}

describe('Playground application identities', () => {
  it('automatically selects one linked HTML and bootstrap application', async () => {
    const result = await analyze(applicationWorkspace([['First.html', host('red')]]))

    const application = applicationForHost(result, firstUri)

    expect(result.applications).toHaveLength(1)
    expect(result.applicationEntryUris).toEqual([firstUri, launchUri])
    expect(result.applicationContextId).toBe(application.id)
    expect(result.applicationEntryUri).toBe(launchUri)
    expect(result.moduleStylesheetProfile).toBeUndefined()
    expect(application.reachableDocumentUris).toEqual(
      expect.arrayContaining([firstUri, launchUri, root + 'Product.tsx']),
    )

    const targets = collectPlaygroundContextualTargets(result)

    expect(targets.some(({ target }) => target.context.ownerUri === firstUri)).toBe(true)
    expect(targets.some(({ target }) => target.element.tagName === 'article')).toBe(true)
    expect(
      targets.every(({ association }) => association.applicationContextId === application.id),
    ).toBe(true)
  })

  it('does not automatically select multiple operations in one document', async () => {
    const result = await analyze(applicationWorkspace([], bootstrap + secondOperation))

    expect(result.applicationEntryUris).toEqual([launchUri])
    expect(result.applications).toHaveLength(2)
    expect(new Set(result.applications?.map(({ id }) => id)).size).toBe(2)
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not resolve an ambiguous explicit file selection arbitrarily', async () => {
    const workspace = applicationWorkspace([], bootstrap + secondOperation)
    const result = await analyze(setPlaygroundApplicationEntry(workspace, 1))

    expect(result.applications).toHaveLength(2)
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
  })

  it('retains distinct operation identities when switching within one file', async () => {
    const workspace = applicationWorkspace([], bootstrap + secondOperation)
    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)
    const [first, second] = initial.applications ?? []

    if (!first || !second) {
      throw new Error('Expected two applications')
    }

    const firstWorkspace = setPlaygroundApplicationEntry(workspace, 1, null, 'discovered', first.id)

    const secondWorkspace = setPlaygroundApplicationEntry(
      firstWorkspace,
      1,
      null,
      'discovered',
      second.id,
    )

    const firstResult = await analyze(firstWorkspace, analyzer)
    const secondResult = await analyze(secondWorkspace, analyzer)

    expect(firstResult.applicationContextId).toBe(first.id)
    expect(secondResult.applicationContextId).toBe(second.id)
    expect(firstResult.applicationEntryUri).toBe(launchUri)
    expect(secondResult.applicationEntryUri).toBe(launchUri)
    expect(firstWorkspace.applicationContextId).toBe(first.id)

    expect(initial.documents).toHaveLength(3)
    expect(firstResult.documents).toHaveLength(initial.documents.length)
    expect(secondResult.documents).toHaveLength(initial.documents.length)

    for (const analysis of initial.documents) {
      expect(
        firstResult.documents.find(({ document }) => document.uri === analysis.document.uri),
      ).toBe(analysis)

      expect(
        secondResult.documents.find(({ document }) => document.uri === analysis.document.uri),
      ).toBe(analysis)
    }

    expect(initial.applicationContextId).toBeUndefined()
    expect(firstResult.applicationContextId).toBe(first.id)

    const targets = collectPlaygroundContextualTargets(secondResult)

    expect(targets.length).toBeGreaterThan(0)
    expect(targets.every(({ association }) => association.applicationContextId === second.id)).toBe(
      true,
    )
  })

  it('keeps two HTML hosts of the same bootstrap distinct', async () => {
    const result = await analyze(
      applicationWorkspace([
        ['First.html', host('red')],
        ['Second.html', host('green')],
      ]),
    )

    const first = applicationForHost(result, firstUri)
    const second = applicationForHost(result, secondUri)

    expect(result.applications).toHaveLength(2)
    expect(first.id).not.toBe(second.id)
    expect(first.entry.location.uri).toBe(launchUri)
    expect(second.entry.location.uri).toBe(launchUri)
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
  })

  it.each([
    [firstUri, secondUri],
    [secondUri, firstUri],
  ])('restricts %s to its own host and reachable markup', async (selected, excluded) => {
    const result = await analyze(
      applicationWorkspace([
        ['First.html', host('red')],
        ['Second.html', host('green')],
      ]),
    )

    const application = applicationForHost(result, selected)
    const targets = collectPlaygroundContextualTargets(result, {
      applicationContextId: application.id,
    })

    expect(targets.some(({ target }) => target.context.ownerUri === selected)).toBe(true)
    expect(targets.some(({ target }) => target.context.ownerUri === excluded)).toBe(false)

    const article = targets.find(({ target }) => target.element.tagName === 'article')

    expect(article).toBeDefined()

    const occurrences = article?.association.occurrences ?? []
    const hostStyles = occurrences.filter(({ resource }) => resource.location.uri === selected)

    expect(hostStyles.length).toBeGreaterThan(0)
    expect(hostStyles.every(({ association }) => association === 'uncertain')).toBe(true)
    expect(occurrences.some(({ resource }) => resource.location.uri === excluded)).toBe(false)
    expect(article?.association.applicationContextId).toBe(application.id)
    expect(article?.association.moduleStylesheetProfile).toBeUndefined()
    expect(article?.association.moduleStylesheetOrder).toBeUndefined()
  })

  it('does not establish stylesheet inclusion or order from a hosted application', async () => {
    const result = await analyze(applicationWorkspace([['First.html', host('red')]]))

    const application = applicationForHost(result, firstUri)
    const targets = collectPlaygroundContextualTargets(result, {
      applicationContextId: application.id,
      moduleStylesheetProfile: 'retained-static-imports',
    })

    expect(targets.length).toBeGreaterThan(0)

    for (const { association } of targets) {
      expect(association.moduleStylesheetProfile).toBeUndefined()
      expect(association.moduleStylesheetOrder).toBeUndefined()

      for (const occurrence of association.occurrences) {
        expect(occurrence.moduleSequenceIndex).toBeUndefined()
        expect(occurrence.moduleInclusionEstablished).toBeUndefined()
      }
    }
  })

  it('does not fall back to a URI when an explicit identity is unknown', async () => {
    const result = await analyze(applicationWorkspace())

    expect(result.applicationContextId).toBeDefined()

    expect(
      collectPlaygroundContextualTargets(result, {
        applicationContextId: 'missing-application',
        applicationEntryUri: launchUri,
      }),
    ).toEqual([])
  })

  it('does not substitute another application for a stale explicit identity', async () => {
    const workspace = applicationWorkspace([], bootstrap + secondOperation)
    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)

    const removed = initial.applications?.find(
      ({ entry }) => entry.location.range.start.offset >= bootstrap.length,
    )

    if (!removed) {
      throw new Error('Expected the second bootstrap operation')
    }

    const selected = setPlaygroundApplicationEntry(
      applicationWorkspace(),
      1,
      null,
      'discovered',
      removed.id,
    )

    const updated = await analyze(selected, analyzer)

    expect(updated.applications).toHaveLength(1)
    expect(updated.applicationContextId).toBeUndefined()
    expect(updated.applicationEntryUri).toBeUndefined()
    expect(initial.applications).toHaveLength(2)
  })

  it('recomputes HTML relationships across project revisions', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const linked = applicationWorkspace([['First.html', host('red')]])
    const missing = applicationWorkspace([['First.html', host('red', './Missing.tsx')]])

    const initial = await analyze(linked, analyzer)
    const changed = await analyze(missing, analyzer)
    const recovered = await analyze(linked, analyzer)

    expect(initial.applications).toHaveLength(1)
    expect(initial.htmlScriptRelationships).toHaveLength(1)
    expect(initial.htmlScriptRelationships?.[0]?.status).toBe('resolved')

    expect(changed.applications).toHaveLength(2)
    expect(changed.htmlScriptRelationships?.[0]?.status).toBe('unresolved')
    expect(changed.htmlScriptRelationships?.[0]?.reason).toBeDefined()
    expect(changed.applicationContextId).toBeUndefined()

    expect(recovered.applicationContextId).toBe(initial.applicationContextId)
    expect(recovered.htmlScriptRelationships?.[0]?.status).toBe('resolved')
    expect(initial.htmlScriptRelationships?.[0]?.status).toBe('resolved')
    expect(Object.isFrozen(initial.applications)).toBe(true)
    expect(Object.isFrozen(initial.htmlScriptRelationships)).toBe(true)
  })
})

describe('Application identity analysis reuse', () => {
  it('reuses unchanged document analysis when switching HTML hosts', async () => {
    const workspace = applicationWorkspace([
      ['First.html', host('red')],
      ['Second.html', host('green')],
    ])

    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)
    const first = applicationForHost(initial, firstUri)
    const second = applicationForHost(initial, secondUri)

    const firstWorkspace = setPlaygroundApplicationEntry(workspace, 4, null, 'discovered', first.id)

    const secondWorkspace = setPlaygroundApplicationEntry(
      firstWorkspace,
      5,
      null,
      'discovered',
      second.id,
    )

    const firstResult = await analyze(firstWorkspace, analyzer)
    const secondResult = await analyze(secondWorkspace, analyzer)
    const restoredResult = await analyze(firstWorkspace, analyzer)

    expect(initial.documents).toHaveLength(5)
    expect(initial.applicationContextId).toBeUndefined()
    expect(firstResult.applicationContextId).toBe(first.id)
    expect(secondResult.applicationContextId).toBe(second.id)
    expect(restoredResult.applicationContextId).toBe(first.id)

    for (const result of [firstResult, secondResult, restoredResult]) {
      expect(result.documents).toHaveLength(initial.documents.length)

      for (const analysis of initial.documents) {
        expect(
          result.documents.find(({ document }) => document.uri === analysis.document.uri),
        ).toBe(analysis)
      }
    }

    const firstTargets = collectPlaygroundContextualTargets(firstResult)
    const secondTargets = collectPlaygroundContextualTargets(secondResult)
    const restoredTargets = collectPlaygroundContextualTargets(restoredResult)

    expect(firstTargets.some(({ target }) => target.context.ownerUri === firstUri)).toBe(true)
    expect(firstTargets.some(({ target }) => target.context.ownerUri === secondUri)).toBe(false)

    expect(secondTargets.some(({ target }) => target.context.ownerUri === secondUri)).toBe(true)
    expect(secondTargets.some(({ target }) => target.context.ownerUri === firstUri)).toBe(false)

    expect(restoredTargets.some(({ target }) => target.context.ownerUri === firstUri)).toBe(true)
    expect(restoredTargets.some(({ target }) => target.context.ownerUri === secondUri)).toBe(false)

    expect(firstResult.applicationContextId).toBe(first.id)
    expect(secondResult.applicationContextId).toBe(second.id)
    expect(initial.applicationContextId).toBeUndefined()
  })
})

describe('Application identity continuity', () => {
  it('does not prefer a standalone application over a hosted application', async () => {
    const workspace = workspaceWith([
      ['Launch.tsx', bootstrap],
      ['Product.tsx', product],
      ['palette.css', '.product { color: purple; }'],
      ['First.html', host('red')],
      ['Independent.tsx', bootstrap],
    ])

    const result = await analyze(workspace)

    expect(result.applications).toHaveLength(2)
    expect(result.applications?.filter(({ host }) => host !== undefined)).toHaveLength(1)
    expect(result.applications?.filter(({ host }) => host === undefined)).toHaveLength(1)
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('preserves the selected operation when renaming a multi-operation file', async () => {
    const workspace = applicationWorkspace([], bootstrap + secondOperation)
    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)

    const application = initial.applications?.find(
      ({ entry }) => entry.location.range.start.offset >= bootstrap.length,
    )

    if (!application) {
      throw new Error('Expected second bootstrap operation')
    }

    const selected = setPlaygroundApplicationEntry(workspace, 1, null, 'discovered', application.id)

    const renamed = renamePlaygroundItem(selected, 1, 'Main.tsx')
    const result = await analyze(renamed, analyzer)

    expect(result.applications).toHaveLength(2)
    expect(result.applicationContextId).toBe(renamed.applicationContextId)
    expect(result.applicationContextId).not.toBe(application.id)
    expect(result.applicationEntryUri).toBe(root + 'Main.tsx')

    const current = result.applications?.find(({ id }) => id === result.applicationContextId)

    expect(current?.entry.location.range).toEqual(application.entry.location.range)
    expect(current?.entry.frameworkId).toBe(application.entry.frameworkId)
    expect(selected.applicationContextId).toBe(application.id)
    expect(selected.items[0]?.name).toBe('Launch.tsx')
  })

  it('remaps both host and bootstrap identities through a folder rename', async () => {
    let workspace = addPlaygroundFolder(createPlaygroundWorkspace(), null, 'Site')

    workspace = addPlaygroundFile(workspace, 1, 'First.html', host('red'))
    workspace = addPlaygroundFile(workspace, 1, 'Launch.tsx', bootstrap)
    workspace = addPlaygroundFile(workspace, 1, 'Product.tsx', product)
    workspace = addPlaygroundFile(workspace, 1, 'palette.css', '.product { color: purple; }')

    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)
    const application = applicationForHost(initial, root + 'Site/First.html')

    const selected = setPlaygroundApplicationEntry(workspace, 2, null, 'discovered', application.id)

    const renamed = renamePlaygroundItem(selected, 1, 'Store')
    const result = await analyze(renamed, analyzer)
    const current = applicationForHost(result, root + 'Store/First.html')

    expect(result.applications).toHaveLength(1)
    expect(current.entry.location.uri).toBe(root + 'Store/Launch.tsx')
    expect(current.entry.location.range).toEqual(application.entry.location.range)
    expect(current.host?.location.range).toEqual(application.host?.location.range)
    expect(result.applicationContextId).toBe(current.id)
    expect(renamed.applicationContextId).toBe(current.id)
    expect(current.id).not.toBe(application.id)
    expect(renamed.applicationEntryId).toBe(2)
    expect(current.scriptRelationships[0]?.status).toBe('resolved')
    expect(selected.applicationContextId).toBe(application.id)
    expect(initial.applicationContextId).toBe(application.id)
  })

  it('does not preserve a hosted identity when a rename breaks its relationship', async () => {
    const workspace = applicationWorkspace([['First.html', host('red')]])
    const analyzer = createPlaygroundAnalyzer()
    const initial = await analyze(workspace, analyzer)
    const application = applicationForHost(initial, firstUri)

    const selected = setPlaygroundApplicationEntry(workspace, 4, null, 'discovered', application.id)

    const renamed = renamePlaygroundItem(selected, 1, 'Main.tsx')
    const result = await analyze(renamed, analyzer)

    expect(result.applications).toHaveLength(2)
    expect(result.htmlScriptRelationships?.[0]?.status).toBe('unresolved')
    expect(result.applicationContextId).toBeUndefined()
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()
    expect(initial.htmlScriptRelationships?.[0]?.status).toBe('resolved')
  })
})

describe('S4-01 authored operation continuity', () => {
  const header = "import { createRoot } from 'react-dom/client'"

  const operations = ['aaa', 'bbb', 'ccc'].map(
    (name) => `createRoot(${name}).render(<section className="${name}"/>)`,
  )

  function source(lines: readonly string[]) {
    return [header, ...lines].join('\n')
  }

  async function prepare() {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = workspaceWith([
      ['Startup.tsx', source(operations)],
      ['unrelated.css', '.example { color: red; }'],
    ])

    const initial = await analyze(workspace, analyzer)

    const applications = [...(initial.applications ?? [])].sort(
      (left, right) =>
        left.entry.location.range.start.offset - right.entry.location.range.start.offset,
    )

    expect(applications).toHaveLength(3)

    const first = applications[0]

    if (!first) {
      throw new Error('Expected the first authored operation')
    }

    const selected = setPlaygroundApplicationEntry(workspace, 1, null, 'discovered', first.id)

    const confirmed = await analyze(selected, analyzer)

    expect(confirmed.applicationContextId).toBe(first.id)

    return { analyzer, selected, first }
  }

  it.each([
    ['deletion', operations.slice(1)],
    [
      'same-length replacement',
      ['createRoot(ddd).render(<section className="ddd"/>)', ...operations.slice(1)],
    ],
    ['reordering', [...operations].reverse()],
  ] as const)('does not transfer a selected identity after %s', async (_description, lines) => {
    const { analyzer, selected, first } = await prepare()

    const edited = updatePlaygroundFile(selected, 1, source(lines))

    const result = await analyze(edited, analyzer)

    expect(result.applications).toHaveLength(lines.length)
    expect(result.applicationContextId).toBeUndefined()
    expect(selected.applicationContextId).toBe(first.id)
  })

  it('preserves an unchanged operation after a later operation is edited', async () => {
    const { analyzer, selected, first } = await prepare()

    const edited = updatePlaygroundFile(
      selected,
      1,
      source([...operations.slice(0, 2), 'createRoot(ddd).render(<section className="ddd"/>)']),
    )

    const result = await analyze(edited, analyzer)

    expect(result.applicationContextId).toBe(first.id)
  })

  it('preserves selection after an unrelated document edit', async () => {
    const { analyzer, selected, first } = await prepare()

    const edited = updatePlaygroundFile(selected, 2, '.example { color: blue; }')

    const result = await analyze(edited, analyzer)

    expect(result.applicationContextId).toBe(first.id)
  })

  it('preserves an unchanged authored operation across a file rename', async () => {
    const { analyzer, selected } = await prepare()

    const renamed = renamePlaygroundItem(selected, 1, 'Renamed.tsx')

    const result = await analyze(renamed, analyzer)

    expect(result.applicationContextId).toBeDefined()
    expect(result.applicationContextId).toBe(renamed.applicationContextId)
    expect(result.applicationEntryUri).toBe(root + 'Renamed.tsx')
  })
})

describe('S4-03 compilation-dependent host relationships', () => {
  const startupUri = root + 'startup.tsx'

  async function discoverBridge(bridge: string) {
    const workspace = workspaceWith([
      ['First.html', host('red', './bridge.ts')],
      ['bridge.ts', bridge],
      [
        'startup.tsx',
        [
          "import { createRoot } from 'react-dom/client'",
          'export interface Model { name: string }',
          'createRoot(container).render(<main>Startup</main>)',
        ].join('\n'),
      ],
    ])

    return analyze(workspace)
  }

  it.each([
    ['declaration-level type-only import', "import type { Model } from './startup.tsx'"],
    ['declaration-level type-only re-export', "export type { Model } from './startup.tsx'"],
    ['inline type-only import', "import { type Model } from './startup.tsx'"],
    ['inline type-only re-export', "export { type Model } from './startup.tsx'"],
  ])('does not establish a hosted bootstrap through %s', async (description, bridge) => {
    const result = await discoverBridge(bridge)

    const relationships = (result.moduleRelationships ?? []).filter(
      ({ importerUri, targetUri }) =>
        importerUri === root + 'bridge.ts' && targetUri === startupUri,
    )

    const inline = description.startsWith('inline')

    if (inline) {
      expect(relationships).toHaveLength(1)
      expect(relationships[0]?.reference.dependencyKind).toBe('type-specifier-dependent')
    } else {
      expect(relationships).toEqual([])
    }

    expect(result.applications).toHaveLength(2)
    expect(result.applicationContextId).toBeUndefined()

    const html = result.applications?.find(({ entry }) => entry.kind === 'document')

    const startup = result.applications?.find(({ entry }) => entry.location.uri === startupUri)

    expect(html).toBeDefined()
    expect(startup).toBeDefined()
    expect(startup?.host).toBeUndefined()

    if (inline) {
      expect(html?.reachableDocumentUris).toContain(startupUri)
    } else {
      expect(html?.reachableDocumentUris).not.toContain(startupUri)
    }
  })

  it.each(["await import('./startup.tsx')", "const load = () => import('./startup.tsx')"])(
    'does not establish a hosted bootstrap through %s',
    async (bridge) => {
      const result = await discoverBridge(bridge)

      const relationships = (result.moduleRelationships ?? []).filter(
        ({ importerUri, targetUri }) =>
          importerUri === root + 'bridge.ts' && targetUri === startupUri,
      )

      expect(relationships).toHaveLength(1)
      expect(relationships[0]?.reference.dependencyKind).toBe('dynamic')

      expect(result.applications).toHaveLength(2)
      expect(result.applicationContextId).toBeUndefined()

      const html = result.applications?.find(({ entry }) => entry.kind === 'document')

      const startup = result.applications?.find(({ entry }) => entry.location.uri === startupUri)

      expect(html).toBeDefined()
      expect(html?.reachableDocumentUris).toContain(startupUri)
      expect(startup).toBeDefined()
      expect(startup?.host).toBeUndefined()
    },
  )

  it.each([
    ['ordinary side-effect import', "import './startup.tsx'"],
    [
      'independent supported path',
      ["import { type Model } from './startup.tsx'", "import './startup.tsx'"].join('\n'),
    ],
    [
      'independent static path alongside a dynamic request',
      ["await import('./startup.tsx')", "import './startup.tsx'"].join('\n'),
    ],
  ])('establishes a hosted bootstrap through an %s', async (_description, bridge) => {
    const result = await discoverBridge(bridge)

    expect(result.applications).toHaveLength(1)
    expect(result.applicationContextId).toBeDefined()
    expect(result.applications?.[0]).toMatchObject({
      entry: { location: { uri: startupUri } },
      host: { location: { uri: firstUri } },
    })

    expect(result.applications?.[0]?.reachableDocumentUris).toContain(startupUri)

    expect(result.moduleStylesheetProfile).toBeUndefined()
  })
})

describe('Corrective application relationship provenance', () => {
  const aUri = root + 'a.tsx'
  const bUri = root + 'b.tsx'

  function operation(name: string) {
    return [
      "import { createRoot } from 'react-dom/client'",
      `createRoot(container).render(<main>${name}</main>)`,
    ].join('\n')
  }

  function html(references: readonly string[]) {
    return [
      '<!doctype html>',
      '<html><head><title>Application</title>',
      ...references.map((src) => `<script type="module" src="${src}"></script>`),
      '</head><body></body></html>',
    ].join('\n')
  }

  it('retains supporting references separately from host-wide potential reachability', async () => {
    const workspace = workspaceWith([
      ['First.html', html(['./a.tsx', './b.tsx', './b.tsx'])],
      ['a.tsx', operation('A')],
      ['b.tsx', operation('B')],
    ])

    const result = await analyze(workspace)

    expect(result.applications).toHaveLength(2)
    expect(result.htmlScriptRelationships).toHaveLength(3)

    const a = result.applications?.find(({ entry }) => entry.location.uri === aUri)

    const b = result.applications?.find(({ entry }) => entry.location.uri === bUri)

    expect(a?.scriptRelationships.map(({ targetUri }) => targetUri)).toEqual([aUri])

    expect(b?.scriptRelationships.map(({ targetUri }) => targetUri)).toEqual([bUri, bUri])

    expect(
      new Set(
        b?.scriptRelationships.map(
          ({ reference }) => reference.specifierLocation.range.start.offset,
        ),
      ).size,
    ).toBe(2)

    for (const application of [a, b]) {
      expect(application?.reachableDocumentUris).toEqual(
        expect.arrayContaining([firstUri, aUri, bUri]),
      )

      expect(Object.isFrozen(application?.scriptRelationships)).toBe(true)

      for (const relationship of application?.scriptRelationships ?? []) {
        expect(result.htmlScriptRelationships).toContain(relationship)
      }
    }

    expect(result.applicationContextId).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('retains only independently supported references to a hosted bootstrap', async () => {
    const workspace = workspaceWith([
      ['First.html', html(['./bridge.ts', './a.tsx'])],
      ['bridge.ts', "import { type Model } from './a.tsx'"],
      ['a.tsx', ['export interface Model { name: string }', operation('A')].join('\n')],
    ])

    const result = await analyze(workspace)

    expect(result.applications).toHaveLength(1)
    expect(result.htmlScriptRelationships).toHaveLength(2)

    const application = result.applications?.[0]

    expect(application?.entry.location.uri).toBe(aUri)
    expect(application?.host?.location.uri).toBe(firstUri)

    expect(application?.scriptRelationships.map(({ reference }) => reference.specifier)).toEqual([
      './a.tsx',
    ])

    expect(application?.reachableDocumentUris).toEqual(
      expect.arrayContaining([firstUri, root + 'bridge.ts', aUri]),
    )

    expect(result.applicationContextId).toBe(application?.id)
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('retains a supported transitive script reference as application provenance', async () => {
    const workspace = workspaceWith([
      ['First.html', html(['./bridge.ts', './b.tsx'])],
      ['bridge.ts', "import './a.tsx'"],
      ['a.tsx', operation('A')],
      ['b.tsx', operation('B')],
    ])

    const result = await analyze(workspace)

    expect(result.applications).toHaveLength(2)

    const a = result.applications?.find(({ entry }) => entry.location.uri === aUri)

    expect(a?.scriptRelationships.map(({ reference }) => reference.specifier)).toEqual([
      './bridge.ts',
    ])

    expect(a?.reachableDocumentUris).toEqual(expect.arrayContaining([firstUri, aUri, bUri]))
  })
})
