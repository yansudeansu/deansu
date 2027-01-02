import type { ExternalStyleReference, ModuleImportReference } from '@deansu/contracts'
import {
  discoverStaticImports,
  getStylesheetLanguage,
  type ModuleAst,
  type ModuleImportSource,
} from './module-import.js'

export function classifyStylesheetImport(
  reference: ModuleImportReference,
): ExternalStyleReference | undefined {
  const languageId = getStylesheetLanguage(reference.specifier)

  if (languageId === undefined) {
    return undefined
  }

  const pathname = reference.specifier.split(/[?#]/, 1)[0] ?? ''
  const isModule = /\.module\.[^./]+$/i.test(pathname)
  const { dependencyKind, ...authoredReference } = reference

  return {
    ...authoredReference,
    ...(dependencyKind === 'type-specifier-dependent' || dependencyKind === 'dynamic'
      ? { dependencyKind }
      : {}),
    resolutionMode: 'module',
    languageId,
    scopes: [{ kind: isModule ? 'unknown' : 'global' }],
  }
}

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
    const stylesheet = classifyStylesheetImport(reference)

    if (stylesheet !== undefined) {
      references.push(stylesheet)
    }
  }

  return references
}
