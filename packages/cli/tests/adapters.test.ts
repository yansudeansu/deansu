import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { describe, expect, it } from 'vitest'

import { selectAnalysisAdapter } from '../src/adapters.js'

describe('selectAnalysisAdapter', () => {
  it('selects the CSS adapter for CSS documents', () => {
    expect(selectAnalysisAdapter('css')).toBe(cssAdapter)
  })

  it('selects the HTML adapter for HTML documents', () => {
    expect(selectAnalysisAdapter('html')).toBe(htmlAdapter)
  })

  it.each(['scss', 'vue', 'typescriptreact', 'CSS', ''])(
    'does not select an adapter for unsupported language %s',
    (languageId) => {
      expect(selectAnalysisAdapter(languageId)).toBeUndefined()
    },
  )
})
