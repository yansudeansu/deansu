import type { FrameworkAdapter, LanguageId, StylingAdapter } from '@deansu/contracts'
import type { DocumentAnalysisAdapter } from './document-analysis.js'

export interface AdapterRegistry {
  readonly size: number
  readonly get: (id: string) => DocumentAnalysisAdapter | undefined
  readonly list: () => readonly DocumentAnalysisAdapter[]
  readonly select: {
    (languageId: LanguageId, kind: 'framework'): FrameworkAdapter | undefined
    (languageId: LanguageId, kind: 'styling'): StylingAdapter | undefined
    (
      languageId: LanguageId,
      kind?: DocumentAnalysisAdapter['kind'],
    ): DocumentAnalysisAdapter | undefined
  }
}

/**
 * Registers explicitly supplied analysis adapters without discovering
 * or instantiating concrete parser implementations.
 */
export function createAdapterRegistry(
  adapters: readonly DocumentAnalysisAdapter[] = [],
): AdapterRegistry {
  const byId = new Map<string, DocumentAnalysisAdapter>()
  const frameworks = new Map<LanguageId, FrameworkAdapter>()
  const styling = new Map<LanguageId, StylingAdapter>()

  for (const adapter of adapters) {
    if (byId.has(adapter.id)) {
      throw new Error(`Duplicate adapter identifier: ${adapter.id}`)
    }

    byId.set(adapter.id, adapter)

    for (const languageId of new Set(adapter.supportedLanguageIds)) {
      const existing =
        adapter.kind === 'framework' ? frameworks.get(languageId) : styling.get(languageId)

      if (existing) {
        throw new Error(
          `Conflicting ${adapter.kind} adapters for language ${languageId}: ${existing.id}, ${adapter.id}`,
        )
      }

      if (adapter.kind === 'framework') {
        frameworks.set(languageId, adapter)
      } else {
        styling.set(languageId, adapter)
      }
    }
  }

  const registered = Object.freeze([...byId.values()])

  function select(languageId: LanguageId, kind: 'framework'): FrameworkAdapter | undefined
  function select(languageId: LanguageId, kind: 'styling'): StylingAdapter | undefined
  function select(
    languageId: LanguageId,
    kind?: DocumentAnalysisAdapter['kind'],
  ): DocumentAnalysisAdapter | undefined
  function select(
    languageId: LanguageId,
    kind?: DocumentAnalysisAdapter['kind'],
  ): DocumentAnalysisAdapter | undefined {
    if (kind === 'framework') {
      return frameworks.get(languageId)
    }

    if (kind === 'styling') {
      return styling.get(languageId)
    }

    const framework = frameworks.get(languageId)
    const stylesheet = styling.get(languageId)

    if (framework && stylesheet) {
      throw new Error(`Ambiguous adapter selection for language: ${languageId}`)
    }

    return framework ?? stylesheet
  }

  return Object.freeze({
    size: registered.length,
    get: (id: string) => byId.get(id),
    list: () => registered,
    select,
  })
}
