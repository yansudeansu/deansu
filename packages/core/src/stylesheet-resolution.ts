import type { AnalysisDiagnostic, StylesheetImport } from '@deansu/contracts'

export interface StylesheetImportDocument {
  readonly uri: string
  readonly imports: readonly StylesheetImport[]
}

export interface ResolvedStylesheetImport {
  readonly rule: StylesheetImport
  readonly stylesheet: ResolvedStylesheet
}

export interface ResolvedStylesheet {
  readonly uri: string
  readonly imports: readonly ResolvedStylesheetImport[]
}

export interface StylesheetImportResolution {
  readonly entry: ResolvedStylesheet | undefined
  readonly orderedUris: readonly string[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export type StylesheetSpecifierResolver = (
  specifier: string,
  importerUri: string,
) => string | undefined

const maxOccurrences = 1024

/**
 * Resolves unconditional, unlayered imports using only supplied documents.
 *
 * Each import occurrence retains its own position in the expansion.
 */
export function resolveStylesheetImports(
  entryUri: string,
  documents: readonly StylesheetImportDocument[],
  resolveSpecifier: StylesheetSpecifierResolver,
): StylesheetImportResolution {
  const available = new Map(documents.map((document) => [document.uri, document]))

  const diagnostics: AnalysisDiagnostic[] = []
  const orderedUris: string[] = []
  const active = new Set<string>()

  let occurrences = 0
  let limitReported = false

  function report(code: string, message: string, rule?: StylesheetImport): void {
    diagnostics.push({
      code,
      message,
      severity: 'warning',
      source: 'stylesheet-imports',
      ...(rule ? { location: rule.location } : {}),
    })
  }

  function visit(document: StylesheetImportDocument): ResolvedStylesheet {
    occurrences += 1
    active.add(document.uri)

    const imports: ResolvedStylesheetImport[] = []

    for (const rule of document.imports) {
      if (rule.placement === 'late') {
        report('stylesheet-import-late', 'Imports must precede other style rules', rule)
        continue
      }

      if (rule.modifiers !== undefined) {
        report(
          'stylesheet-import-modifiers-unsupported',
          'Import layers and conditions are not resolved yet',
          rule,
        )
        continue
      }

      const uri = resolveSpecifier(rule.specifier, document.uri)

      if (uri === undefined) {
        report('stylesheet-import-unsupported', `Cannot resolve ${rule.specifier}`, rule)
        continue
      }

      const imported = available.get(uri)

      if (!imported) {
        report('stylesheet-import-missing', `Stylesheet not found: ${rule.specifier}`, rule)
        continue
      }

      if (active.has(uri)) {
        report('stylesheet-import-cycle', `Circular import: ${[...active, uri].join(' → ')}`, rule)
        continue
      }

      if (occurrences >= maxOccurrences) {
        if (!limitReported) {
          report('stylesheet-import-limit', 'Stylesheet import expansion limit reached', rule)

          limitReported = true
        }

        continue
      }

      imports.push({
        rule,
        stylesheet: visit(imported),
      })
    }

    active.delete(document.uri)
    orderedUris.push(document.uri)

    return { uri: document.uri, imports }
  }

  const root = available.get(entryUri)

  if (!root) {
    report('stylesheet-entry-missing', `Entry stylesheet not found: ${entryUri}`)
  }

  const entry = root ? visit(root) : undefined

  return { entry, orderedUris, diagnostics }
}
