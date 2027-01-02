import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

describe('Authored module dependency classification', () => {
  it('distinguishes static and dynamic module requests and excludes declaration-level type-only imports', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'App.tsx',
      `import './Setup'
import { value } from './Value'
import { type Model } from './InlineType'
import { type Model as MixedModel, value as mixedValue } from './Mixed'
import type { Model as ErasedModel } from './Erased'
export { value as reExported } from './ReExport'
export * from './Star'
export type { Model as ExportedModel } from './ErasedExport'
const loadLazy = () => import('./Lazy')
export default function App() {
  return <article className="card">Card</article>
}`,
    )

    for (const name of [
      'Setup',
      'Value',
      'InlineType',
      'Mixed',
      'Erased',
      'ReExport',
      'Star',
      'ErasedExport',
      'Lazy',
    ]) {
      workspace = addPlaygroundFile(
        workspace,
        null,
        `${name}.tsx`,
        `export type Model = string
export const value = 'value'`,
      )
    }

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const dependencies = (update.result.moduleRelationships ?? [])
      .filter(({ importerUri }) => importerUri === 'playground:///App.tsx')
      .map(({ reference }) => ({
        specifier: reference.specifier,
        dependencyKind: reference.dependencyKind,
      }))

    expect(dependencies).toEqual([
      { specifier: './Setup', dependencyKind: 'side-effect' },
      { specifier: './Value', dependencyKind: 'binding' },
      { specifier: './InlineType', dependencyKind: 'type-specifier-dependent' },
      { specifier: './Mixed', dependencyKind: 'binding' },
      { specifier: './ReExport', dependencyKind: 're-export' },
      { specifier: './Star', dependencyKind: 're-export' },
      { specifier: './Lazy', dependencyKind: 'dynamic' },
    ])
  })

  it.each(['react', 'angular', 'vue', 'svelte'] as const)(
    'preserves component import classification in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed analysis')
      }

      const relationship = update.result.moduleRelationships?.find(
        ({ importerUri, targetUri }) =>
          importerUri === update.result.applicationEntryUri && targetUri.includes('/components/'),
      )

      expect(relationship).toBeDefined()
      expect(relationship?.reference.dependencyKind).toBe('binding')
    },
  )
})

it.each(['complete', 'missing', 'dynamic'] as const)(
  'isolates private styles across application roots with %s dependencies',
  async (scenario) => {
    let workspace = createPlaygroundWorkspace()

    const files = [
      [
        'Storefront.tsx',
        `import { Notice } from './shared'
import './storefront.css'
${scenario === 'missing' ? "import './Missing'" : ''}
${scenario === 'dynamic' ? "const load = () => import('./Deferred')" : ''}
export default function Storefront() {
  return <main><Notice /></main>
}`,
      ],
      [
        'Backoffice.tsx',
        `import { Notice } from './shared'
import './backoffice.css'
export default function Backoffice() {
  return <aside><Notice /></aside>
}`,
      ],
      ['shared.ts', "export { Notice } from './Notice'"],
      [
        'Notice.tsx',
        `import './notice.css'
export function Notice() {
  return <section className="notice">Notice</section>
}`,
      ],
      ['notice.css', '@import "./tokens.css"; .notice { padding: 1rem; }'],
      ['tokens.css', '.notice { color: navy; }'],
      ['storefront.css', '.notice { background: white; }'],
      ['backoffice.css', '.notice { background: black; }'],
    ] as const

    for (const [name, content] of files) {
      workspace = addPlaygroundFile(workspace, null, name, content)
    }

    if (scenario === 'dynamic') {
      workspace = addPlaygroundFile(
        workspace,
        null,
        'Deferred.tsx',
        `import './deferred.css'
export const deferred = true`,
      )
      workspace = addPlaygroundFile(workspace, null, 'deferred.css', '.notice { color: orange; }')
    }

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const project = update.result

    function getNotice(entry: string) {
      const targets = collectPlaygroundContextualTargets(project, {
        applicationEntryUri: `playground:///${entry}`,
      })

      const notice = targets.find(
        ({ target }) =>
          target.context.ownerUri === 'playground:///Notice.tsx' &&
          target.element.tagName === 'section',
      )

      if (notice === undefined) {
        throw new Error(`Expected shared Notice in ${entry}`)
      }

      return notice
    }

    const storefront = getNotice('Storefront.tsx')
    const backoffice = getNotice('Backoffice.tsx')

    function getSources(notice: ReturnType<typeof getNotice>) {
      return notice.association.occurrences.flatMap(({ occurrence }) =>
        occurrence.analysis.result.rules.map(({ location }) => location.uri),
      )
    }

    const storefrontSources = getSources(storefront)
    const staticStorefrontSources = storefrontSources.filter(
      (uri) => uri !== 'playground:///deferred.css',
    )

    expect(staticStorefrontSources.toSorted()).toEqual([
      'playground:///notice.css',
      'playground:///storefront.css',
      'playground:///tokens.css',
    ])

    expect(getSources(backoffice).toSorted()).toEqual([
      'playground:///backoffice.css',
      'playground:///notice.css',
      'playground:///tokens.css',
    ])

    expect(storefront.association.applicationEntryUri).toBe('playground:///Storefront.tsx')
    expect(backoffice.association.applicationEntryUri).toBe('playground:///Backoffice.tsx')

    for (const notice of [storefront, backoffice]) {
      const keys = notice.association.occurrences.map(({ key }) => key)

      expect(new Set(keys).size).toBe(keys.length)
      expect(notice.association.moduleStylesheetProfile).toBeUndefined()
      expect(
        notice.association.occurrences.every(
          ({ moduleSequenceIndex }) => moduleSequenceIndex === undefined,
        ),
      ).toBe(true)
    }

    expect(backoffice.association.moduleStylesheetOrder?.limitations).toEqual([])

    const order = storefront.association.moduleStylesheetOrder

    if (order === undefined) {
      throw new Error('Expected authored module stylesheet order')
    }

    if (scenario === 'complete') {
      expect(order.limitations).toEqual([])
    } else {
      expect(order.limitations).toEqual([
        expect.objectContaining({
          reason: scenario === 'missing' ? 'unresolved-module-reference' : 'dynamic-dependency',
          ownerUri: 'playground:///Storefront.tsx',
          reference: expect.objectContaining({
            specifier: scenario === 'missing' ? './Missing' : './Deferred',
          }),
        }),
      ])
    }

    expect(
      order.occurrences
        .flatMap(({ occurrence }) =>
          occurrence.analysis.result.rules.map(({ location }) => location.uri),
        )
        .toSorted(),
    ).toEqual([
      'playground:///notice.css',
      'playground:///storefront.css',
      'playground:///tokens.css',
    ])

    for (const occurrence of storefront.association.occurrences) {
      const isDeferred = occurrence.occurrence.analysis.result.rules.some(
        ({ location }) => location.uri === 'playground:///deferred.css',
      )

      if (isDeferred) {
        expect(occurrence.association).toBe('uncertain')
        expect(occurrence.moduleInclusionEstablished).toBeUndefined()
        expect(occurrence.moduleSequenceIndex).toBeUndefined()
      }
    }
  },
)
