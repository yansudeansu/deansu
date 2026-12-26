import { extractCssImports } from '@deansu/adapter-css'
import {
  resolveStylesheetImports,
  type StylesheetImportDocument,
  type StylesheetImportResolution,
} from '@deansu/core'

import { cssEntryUri, playgroundStylesheetUri, type PlaygroundWorkspace } from './workspace.js'

export interface PlaygroundStylesheetResolution extends StylesheetImportResolution {
  readonly documents: readonly StylesheetImportDocument[]
}

/**
 * Resolves filenames within the flat, in-memory workspace.
 */
function resolveSpecifier(specifier: string): string | undefined {
  const name = specifier.replace(/^(?:\.\/|\/)/, '')

  return playgroundStylesheetUri(name)
}

/**
 * Determines which stylesheets participate in the rendered document.
 *
 * All workspace stylesheets remain available for source exploration.
 */
export function resolvePlaygroundStylesheets(
  workspace: PlaygroundWorkspace,
): PlaygroundStylesheetResolution {
  const documents = workspace.files
    .filter((file) => file.languageId === 'css')
    .map((file) => ({
      uri: file.uri,
      imports: extractCssImports(file).imports,
    }))

  return {
    ...resolveStylesheetImports(cssEntryUri, documents, resolveSpecifier),
    documents,
  }
}
