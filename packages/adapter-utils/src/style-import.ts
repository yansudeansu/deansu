import type { ExternalStyleReference } from '@deansu/contracts'
import {
  discoverStaticImports,
  getStylesheetLanguage,
  type ModuleAst,
  type ModuleImportSource,
} from './module-import.js'

export function discoverStyleImports(
  ast: ModuleAst,
  source: ModuleImportSource,
): readonly ExternalStyleReference[] {
  const references: ExternalStyleReference[] = []

  for (const reference of discoverStaticImports(
    ast,
    source,
    (specifier) => getStylesheetLanguage(specifier) !== undefined,
  )) {
    const languageId = getStylesheetLanguage(reference.specifier)

    if (languageId === undefined) {
      continue
    }

    const pathname = reference.specifier.split(/[?#]/, 1)[0] ?? ''
    const isModule = /\.module\.[^./]+$/i.test(pathname)

    references.push({
      ...reference,
      resolutionMode: 'module',
      languageId,
      scopes: [{ kind: isModule ? 'unknown' : 'global' }],
    })
  }

  return references
}
