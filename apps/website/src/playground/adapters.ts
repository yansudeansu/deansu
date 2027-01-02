import type { LanguageId, StylingAdapter } from '@deansu/contracts'
import { createAdapterRegistry, type DocumentAnalysisAdapter } from '@deansu/core'

export function getPlaygroundAdapterKey(languageIds: readonly LanguageId[]): string {
  const languages = new Set(languageIds)

  return [
    languages.has('html') ? 'html' : '',
    languages.has('vue') ? 'vue' : '',
    languages.has('javascript') ||
    languages.has('typescript') ||
    languages.has('javascriptreact') ||
    languages.has('typescriptreact')
      ? 'script'
      : '',
    languages.has('svelte') ? 'svelte' : '',
    languages.has('css') ? 'css' : '',
  ]
    .filter(Boolean)
    .join(',')
}

export async function createPlaygroundAdapters(key: string) {
  const frameworks = new Set(key.split(',').filter(Boolean))
  const adapters: DocumentAnalysisAdapter[] = []
  const contextualStyles = new Map<string, StylingAdapter>()

  if (frameworks.size > 0) {
    const { createCssAdapter } = await import('@deansu/adapter-css')

    adapters.push(createCssAdapter({ includeSelectorPatterns: true }))

    if (frameworks.has('vue')) {
      const { vueAdapter, vueSelectorArgumentPseudos } = await import('@deansu/adapter-vue')

      adapters.push(vueAdapter)
      contextualStyles.set(
        'vue',
        createCssAdapter({
          includeSelectorPatterns: true,
          selectorArgumentPseudos: vueSelectorArgumentPseudos,
        }),
      )
    }

    if (frameworks.has('svelte')) {
      const { svelteAdapter, svelteSelectorArgumentPseudos } =
        await import('@deansu/adapter-svelte')

      adapters.push(svelteAdapter)
      contextualStyles.set(
        'svelte',
        createCssAdapter({
          includeSelectorPatterns: true,
          selectorArgumentPseudos: svelteSelectorArgumentPseudos,
        }),
      )
    }
  }

  if (frameworks.has('html') || frameworks.has('script')) {
    const { htmlAdapter } = await import('@deansu/adapter-html')

    adapters.push(htmlAdapter)
  }

  if (frameworks.has('script')) {
    const [
      { createScriptAdapter },
      { createReactScriptInterpreter },
      { createAngularScriptInterpreter },
      { createVueScriptInterpreter },
      { createSvelteScriptInterpreter },
    ] = await Promise.all([
      import('@deansu/script-analysis'),
      import('@deansu/adapter-react'),
      import('@deansu/adapter-angular'),
      import('@deansu/adapter-vue/script'),
      import('@deansu/adapter-svelte/script'),
    ])

    adapters.push(
      createScriptAdapter([
        createReactScriptInterpreter(),
        createAngularScriptInterpreter(),
        createVueScriptInterpreter(),
        createSvelteScriptInterpreter(),
      ]),
    )
  }

  return {
    registry: createAdapterRegistry(adapters),
    selectContextualStylingAdapter(
      languageId: LanguageId,
      frameworkAdapterId: string,
    ): StylingAdapter | undefined {
      return languageId === 'css' ? contextualStyles.get(frameworkAdapterId) : undefined
    },
  }
}
