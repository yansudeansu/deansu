import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'

describe('Playground authored local module imports', () => {
  it.each([
    ['react', './components/Card'],
    ['angular', './components/card.component'],
    ['vue', './components/Card.vue'],
    ['svelte', './components/Card.svelte'],
  ] as const)('preserves local component import evidence in %s', async (framework, specifier) => {
    const workspace = await loadPlaygroundExample(framework)
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const imports = update.result.effectiveDocuments.flatMap((analysis) =>
      analysis.kind === 'framework' ? (analysis.result.moduleImports ?? []) : [],
    )

    expect(imports.map(({ specifier }) => specifier)).toEqual([specifier])

    const reference = imports[0]
    const document = update.result.sourceDocuments.find(
      ({ uri }) => uri === reference?.specifierLocation.uri,
    )

    expect(reference).toBeDefined()
    expect(document).toBeDefined()

    if (!reference || !document) {
      throw new Error('Expected authored import source')
    }

    expect(
      document.content.slice(
        reference.specifierLocation.range.start.offset,
        reference.specifierLocation.range.end.offset,
      ),
    ).toBe(specifier)
  })
})
