import type { ScriptInterpreter } from '@deansu/script-analysis'
import { interpretReactDocument } from './adapter.js'

/**
 * Interprets framework-specific findings from shared script syntax.
 */
export function createReactScriptInterpreter(): ScriptInterpreter {
  return {
    id: 'react',
    supportedLanguageIds: ['javascriptreact', 'typescriptreact'],
    interpret(document, parsed) {
      return interpretReactDocument(document, parsed, undefined, false)
    },
  }
}
