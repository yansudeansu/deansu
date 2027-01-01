import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createCssAdapter, cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import {
  createSvelteScriptInterpreter,
  svelteAdapter,
  svelteSelectorArgumentPseudos,
} from '@deansu/adapter-svelte'
import {
  createVueScriptInterpreter,
  vueAdapter,
  vueSelectorArgumentPseudos,
} from '@deansu/adapter-vue'
import type { LanguageId } from '@deansu/contracts'
import { createAdapterRegistry, type DocumentAnalysisAdapter } from '@deansu/core'
import { createScriptAdapter } from '@deansu/script-analysis'

const scriptAdapter = createScriptAdapter([
  createReactScriptInterpreter(),
  createAngularScriptInterpreter(),
  createVueScriptInterpreter(),
  createSvelteScriptInterpreter(),
])

const adapters: readonly DocumentAnalysisAdapter[] = [
  cssAdapter,
  htmlAdapter,
  scriptAdapter,
  vueAdapter,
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
