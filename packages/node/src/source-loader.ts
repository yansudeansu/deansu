import type { LanguageId, SourceDocument } from '@deansu/contracts'
import { pathToFileURL } from 'node:url'
import { readBoundedTextFile } from './bounded-file-reader.js'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'

export { validateMaxFileBytes } from './bounded-file-reader.js'

export const defaultMaxFileBytes = 1024 * 1024

export type SourceLoadResult =
  | {
      readonly kind: 'loaded'
      readonly document: SourceDocument
    }
  | {
      readonly kind: 'skipped'
      readonly diagnostic: ProjectDiscoveryDiagnostic
    }

export async function loadSourceDocument(
  filePath: string,
  languageId: LanguageId,
  maxFileBytes = defaultMaxFileBytes,
): Promise<SourceLoadResult> {
  const uri = pathToFileURL(filePath).href

  function skip(code: string, message: string): SourceLoadResult {
    return {
      kind: 'skipped',
      diagnostic: {
        uri,
        code,
        message,
        severity: 'warning',
        source: 'node',
      },
    }
  }

  const result = await readBoundedTextFile(filePath, maxFileBytes)

  switch (result.kind) {
    case 'loaded':
      return {
        kind: 'loaded',
        document: {
          uri,
          languageId,
          content: result.content,
        },
      }

    case 'not-regular-file':
      return skip('node-not-regular-file', 'Source path is not a regular file')

    case 'file-changed':
      return skip('node-file-changed', 'Source file changed before it could be read')

    case 'file-too-large':
      return skip(
        'node-file-too-large',
        `Source file exceeds the maximum size of ${maxFileBytes} bytes`,
      )

    case 'missing':
    case 'unreadable-file':
      return skip('node-unreadable-file', 'Unable to read source file')
  }
}
