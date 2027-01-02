import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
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
