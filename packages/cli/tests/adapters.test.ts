import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { svelteAdapter } from '@deansu/adapter-svelte'
import { vueAdapter } from '@deansu/adapter-vue'
import { describe, expect, it } from 'vitest'

import { adapterRegistry } from '../src/adapters.js'

describe('adapterRegistry', () => {
  it.each(['javascript', 'typescript', 'javascriptreact', 'typescriptreact'])(
    'selects the same composed script adapter for %s',
    (languageId) => {
      const adapter = adapterRegistry.select(languageId)

      expect(adapter?.id).toBe('script')
      expect(adapter?.kind).toBe('framework')
      expect(adapter).toBe(adapterRegistry.select('typescript'))

      if (adapter?.kind !== 'framework') {
        throw new Error('Expected composed framework adapter')
      }

      expect(adapter.getFrameworkCapabilities?.('react')).toBeDefined()
      expect(adapter.getFrameworkCapabilities?.('angular')?.externalTemplates).toBeDefined()
      expect(adapter.getFrameworkCapabilities?.('angular')?.analyzeStyleBoundaries).toBeDefined()
      expect(adapter.getFrameworkCapabilities?.('unknown')).toBeUndefined()
    },
  )

  it.each([
    ['css', cssAdapter],
    ['html', htmlAdapter],
    ['vue', vueAdapter],
    ['svelte', svelteAdapter],
  ] as const)('selects the registered adapter for %s', (languageId, adapter) => {
    expect(adapterRegistry.select(languageId)).toBe(adapter)
  })

  it.each(['scss', 'sass', 'less', 'CSS', ''])(
    'does not select an adapter for unsupported language %s',
    (languageId) => {
      expect(adapterRegistry.select(languageId)).toBeUndefined()
    },
  )
})
