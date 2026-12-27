import type { AnalysisDiagnostic, StylesheetImport } from '@deansu/contracts'

/**
 * Identifies authored imports whose expansion is not currently supported.
 *
 * Eligibility does not establish full stylesheet validity.
 */
export function getStylesheetImportDiagnostic(
  rule: StylesheetImport,
): AnalysisDiagnostic | undefined {
  if (rule.placement === 'late') {
    return {
      code: 'stylesheet-import-late',
      message: 'Imports must precede other style rules',
      severity: 'warning',
      source: 'stylesheet-imports',
      location: rule.location,
    }
  }

  if (rule.modifiers !== undefined) {
    return {
      code: 'stylesheet-import-modifiers-unsupported',
      message: 'Import layers and conditions are not resolved yet',
      severity: 'warning',
      source: 'stylesheet-imports',
      location: rule.location,
    }
  }

  return undefined
}
