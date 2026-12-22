import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import type { LanguageId } from '@deansu/contracts'
import type { DocumentAnalysisAdapter } from '@deansu/core'

const adapters: readonly DocumentAnalysisAdapter[] = [cssAdapter, htmlAdapter]

export function selectAnalysisAdapter(languageId: LanguageId): DocumentAnalysisAdapter | undefined {
  return adapters.find((adapter) => adapter.supportedLanguageIds.includes(languageId))
}
