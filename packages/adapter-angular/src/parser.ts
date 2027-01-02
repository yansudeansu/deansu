import type { SourceDocument } from '@deansu/contracts'
import { parseScriptDocument } from '@deansu/script-analysis'
import type { ScriptParseResult } from '@deansu/script-analysis'

export function parseAngularDocument(document: SourceDocument): ScriptParseResult {
  return parseScriptDocument(document, {
    diagnosticSource: 'angular',
    supportedLanguageIds: ['typescript'],
    legacyDecorators: true,
  })
}
