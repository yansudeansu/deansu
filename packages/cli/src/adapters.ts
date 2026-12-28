import { angularAdapter } from '@deansu/adapter-angular'
import { createCssAdapter, cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { reactAdapter } from '@deansu/adapter-react'
import { svelteAdapter, svelteSelectorArgumentPseudos } from '@deansu/adapter-svelte'
import { vueAdapter, vueSelectorArgumentPseudos } from '@deansu/adapter-vue'
import type { LanguageId } from '@deansu/contracts'
import { createAdapterRegistry, type DocumentAnalysisAdapter } from '@deansu/core'

const adapters: readonly DocumentAnalysisAdapter[] = [
  cssAdapter,
  htmlAdapter,
  reactAdapter,
  vueAdapter,
  angularAdapter,
  svelteAdapter,
]

export const adapterRegistry = createAdapterRegistry(adapters)

const vueCssAdapter = createCssAdapter({
  selectorArgumentPseudos: vueSelectorArgumentPseudos,
})

const svelteCssAdapter = createCssAdapter({
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})

export function selectContextualStylingAdapter(languageId: LanguageId, frameworkAdapterId: string) {
  if (languageId !== 'css') {
    return undefined
  }

  switch (frameworkAdapterId) {
    case 'vue':
      return vueCssAdapter

    case 'svelte':
      return svelteCssAdapter

    default:
      return undefined
  }
}
