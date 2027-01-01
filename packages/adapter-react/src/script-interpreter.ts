import type { ScriptInterpreter } from '@deansu/script-analysis'
import { interpretReactDocument } from './adapter.js'
import { discoverReactBootstrap } from './bootstrap.js'
import { createReactSource } from './source.js'

/**
 * Interprets framework-specific findings from shared script syntax.
 */
export function createReactScriptInterpreter(): ScriptInterpreter {
  return {
    id: 'react',
    supportedLanguageIds: ['javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    interpret(document, parsed) {
      if (document.languageId === 'javascriptreact' || document.languageId === 'typescriptreact') {
        return interpretReactDocument(document, parsed, undefined, false)
      }

      const diagnostics = [...parsed.diagnostics]
      const applicationEntries = discoverReactBootstrap(
        parsed,
        createReactSource(document),
        diagnostics,
      )

      return {
        documentUri: document.uri,
        status: !parsed.ast ? 'failed' : diagnostics.length > 0 ? 'partial' : 'complete',
        diagnostics,
        classReferences: [],
        styleBlocks: [],
        ...(applicationEntries !== undefined ? { applicationEntries } : {}),
      }
    },
  }
}
