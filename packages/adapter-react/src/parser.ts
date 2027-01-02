import type { SourceDocument } from '@deansu/contracts'
import { parseScriptDocument } from '@deansu/script-analysis'
import type { ScriptParseResult } from '@deansu/script-analysis'

export function parseReactDocument(document: SourceDocument): ScriptParseResult {
  return parseScriptDocument(document, {
    diagnosticSource: 'react',
    supportedLanguageIds: ['javascriptreact', 'typescriptreact'],
    legacyDecorators: false,
  })
}
