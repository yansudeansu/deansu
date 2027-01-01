import { discoverAngularBootstrap } from './bootstrap.js'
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
    supportedLanguageIds: ['javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    interpret(document, parsed) {
      const bootstrapDiagnostics = [...parsed.diagnostics]
      const applicationEntries = discoverAngularBootstrap(document, parsed, bootstrapDiagnostics)

      if (document.languageId === 'typescript' || document.languageId === 'typescriptreact') {
        const result = interpretAngularDocument(document, parsed, undefined, false, (evidence) =>
          scopeEvidence.retain(document, evidence),
        )
        const diagnostics = [
          ...result.diagnostics,
          ...bootstrapDiagnostics.slice(parsed.diagnostics.length),
        ]

        return {
          ...result,
          diagnostics,
          status:
            result.status === 'complete' && diagnostics.length > 0 ? 'partial' : result.status,
          ...(applicationEntries !== undefined ? { applicationEntries } : {}),
        }
      }

      return {
        documentUri: document.uri,
        status: !parsed.ast ? 'failed' : bootstrapDiagnostics.length > 0 ? 'partial' : 'complete',
        diagnostics: bootstrapDiagnostics,
        classReferences: [],
        styleBlocks: [],
        ...(applicationEntries !== undefined ? { applicationEntries } : {}),
      }
    },
  }
}
