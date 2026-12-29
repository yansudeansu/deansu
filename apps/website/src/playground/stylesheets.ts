import { extractCssImports } from '@deansu/adapter-css'
import {
  resolveStylesheetImports,
  type StylesheetImportDocument,
  type StylesheetImportResolution,
} from '@deansu/core'
import { resolvePlaygroundResource } from './resources.js'
import { getPlaygroundFiles, type PlaygroundWorkspace } from './workspace.js'

export interface PlaygroundStylesheetResolution extends StylesheetImportResolution {
  readonly documents: readonly StylesheetImportDocument[]
}

export function resolvePlaygroundStylesheets(
  workspace: PlaygroundWorkspace,
  entryUri: string,
): PlaygroundStylesheetResolution {
  const documents = getPlaygroundFiles(workspace)
    .filter((file) => file.languageId === 'css')
    .map((file) => ({
      uri: file.uri,
      imports: extractCssImports(file).imports,
    }))

  return {
    ...resolveStylesheetImports(entryUri, documents, resolvePlaygroundResource),
    documents,
  }
}
