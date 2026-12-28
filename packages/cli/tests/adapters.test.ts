import { angularAdapter } from '@deansu/adapter-angular'
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { reactAdapter } from '@deansu/adapter-react'
import { svelteAdapter } from '@deansu/adapter-svelte'
import { vueAdapter } from '@deansu/adapter-vue'
import { describe, expect, it } from 'vitest'

import { adapterRegistry } from '../src/adapters.js'

describe('adapterRegistry', () => {
  it.each([
    ['css', cssAdapter],
    ['html', htmlAdapter],
    ['javascriptreact', reactAdapter],
    ['typescriptreact', reactAdapter],
    ['typescript', angularAdapter],
    ['vue', vueAdapter],
    ['svelte', svelteAdapter],
  ] as const)('selects the registered adapter for %s', (languageId, adapter) => {
    expect(adapterRegistry.select(languageId)).toBe(adapter)
  })

  it.each(['scss', 'sass', 'less', 'javascript', 'CSS', ''])(
    'does not select an adapter for unsupported language %s',
    (languageId) => {
      expect(adapterRegistry.select(languageId)).toBeUndefined()
    },
  )
})
