import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import {
  presentPlaygroundCascade,
  selectPlaygroundCascadeTarget,
} from '../src/playground/cascade-presentation.js'

describe('Playground example target selection', () => {
  it.each(['html', 'react', 'angular', 'vue', 'svelte'] as const)(
    'selects the authored card element in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const entries = collectPlaygroundContextualTargets(update.result)
      const targets = presentPlaygroundCascade(update.result)
      const article = entries.find(
        ({ target }) =>
          target.element.tagName === 'article' && target.element.identity === 'native',
      )

      expect(article).toBeDefined()

      if (!article) {
        throw new Error('Expected authored article')
      }

      expect(selectPlaygroundCascadeTarget(targets, null)).toBe(article.id)

      expect(targets.find(({ id }) => id === article.id)?.authoredNative).toBe(true)

      if (framework !== 'html') {
        const invocation = entries.find(({ target }) =>
          ['card', 'app-card'].includes(target.element.tagName.toLowerCase()),
        )

        expect(invocation).toBeDefined()

        if (!invocation) {
          throw new Error('Expected authored component invocation')
        }

        expect(selectPlaygroundCascadeTarget(targets, invocation.id)).toBe(invocation.id)
      }
    },
  )
})
