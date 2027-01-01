import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'

describe('Playground example stylesheet discovery', () => {
  it.each(['html', 'react', 'angular', 'vue', 'svelte'] as const)(
    'discovers the authored global stylesheet in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const relationships = update.result.resourceRelationships

      expect(
        relationships.some(
          ({ resource, target }) =>
            resource.kind === 'external-style' &&
            target.kind === 'resolved' &&
            target.uri === 'playground:///styles/global.css',
        ),
      ).toBe(true)
    },
  )
})
