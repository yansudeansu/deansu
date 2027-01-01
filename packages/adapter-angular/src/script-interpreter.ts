import { createAngularCapabilities } from './capabilities.js'
import type { ScriptInterpreter } from '@deansu/script-analysis'
import { createExternalTemplateScopeEvidence } from './external-template-scope-evidence.js'
import { interpretAngularDocument } from './document-analysis.js'

/**
 * Interprets framework-specific findings from shared script syntax.
 */
export function createAngularScriptInterpreter(): ScriptInterpreter {
  const scopeEvidence = createExternalTemplateScopeEvidence()

  return {
    id: 'angular',
    ...createAngularCapabilities(scopeEvidence),
    supportedLanguageIds: ['typescript', 'typescriptreact'],
    interpret(document, parsed) {
      return interpretAngularDocument(document, parsed, undefined, false, (evidence) =>
        scopeEvidence.retain(document, evidence),
      )
    },
  }
}
