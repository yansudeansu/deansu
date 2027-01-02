import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'

describe('Playground cascade presentation details', () => {
  it.each(['html', 'react', 'angular', 'vue', 'svelte'] as const)(
    'presents shared limitations and educational details in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer({
        moduleStylesheetProfile: 'retained-static-imports',
      }).analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed analysis')
      }

      const target = presentPlaygroundCascade(update.result).find(
        ({ label }) => label === 'article.card',
      )

      if (!target) {
        throw new Error('Expected authored Card element')
      }

      expect(target.notices?.filter(({ id }) => id === 'runtime-order-unavailable')).toHaveLength(
        framework === 'html' || framework === 'react' ? 0 : 1,
      )

      expect(target.notices?.filter(({ id }) => id === 'retained-static-imports')).toHaveLength(
        framework === 'react' ? 1 : 0,
      )

      const color = target.properties.find(({ name }) => name === 'color')

      expect(color?.details?.length).toBeGreaterThan(0)
      expect(color?.references?.length).toBeGreaterThan(0)

      expect(target.properties.every(({ details }) => details !== undefined)).toBe(true)

      expect(
        target.properties.every(
          ({ summary }) => !summary?.includes('declaration ranking is unresolved'),
        ),
      ).toBe(true)

      expect(color?.status).toBe(
        framework === 'html' || framework === 'react' ? 'Established priority' : 'Provisional',
      )

      for (const property of target.properties) {
        const references = property.references ?? []
        expect(new Set(references.map(({ id }) => id)).size).toBe(references.length)
        expect(references.every(({ url }) => url.startsWith('https://'))).toBe(true)
      }
    },
  )
})
