import type { AnalysisDiagnostic, SourceDocument, StylesheetImport } from '@deansu/contracts'
import { ident, type StyleSheet } from 'css-tree'
import { parseCssDocument } from './parser.js'
import { createCssSourceReader, type CssSourceReader } from './source.js'

export interface CssImportExtractionResult {
  readonly imports: readonly StylesheetImport[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function discoverStylesheetImports(
  stylesheet: StyleSheet,
  document: SourceDocument,
  source: CssSourceReader,
): readonly StylesheetImport[] {
  const imports: StylesheetImport[] = []
  let leading = true

  for (const node of stylesheet.children.toArray()) {
    if (node.type !== 'Atrule') {
      leading = false
      continue
    }

    const name = ident.decode(node.name).toLowerCase()

    if (name !== 'import') {
      if (node.block || (name !== 'charset' && name !== 'layer')) {
        leading = false
      }

      continue
    }

    if (node.block || node.prelude?.type !== 'AtrulePrelude') {
      continue
    }

    const [target, ...modifiers] = node.prelude.children.toArray()

    if (!target || (target.type !== 'String' && target.type !== 'Url')) {
      continue
    }

    const location = source.read(node).location
    const specifierLocation = source.read(target).location

    const modifierText = document.content
      .slice(
        specifierLocation.range.end.offset,
        source.read(node.prelude).location.range.end.offset,
      )
      .trim()

    imports.push({
      specifier: target.value,
      location,
      specifierLocation,
      placement: leading ? 'leading' : 'late',
      ...(modifiers.length > 0 ? { modifiers: modifierText } : {}),
    })
  }

  return imports
}

/**
 * Extracts top-level CSS imports without resolving or loading resources.
 */
export function extractCssImports(document: SourceDocument): CssImportExtractionResult {
  const parsed = parseCssDocument(document)

  return {
    imports: parsed.stylesheet
      ? discoverStylesheetImports(parsed.stylesheet, document, createCssSourceReader(document))
      : [],
    diagnostics: parsed.diagnostics,
  }
}
