import { createSourceLocationResolver } from '@deansu/contracts'
import { discoverBootstrapEntries } from '@deansu/script-analysis'
import type { ScriptInterpreter } from '@deansu/script-analysis'

export function createVueScriptInterpreter(): ScriptInterpreter {
  return {
    id: 'vue',
    supportedLanguageIds: ['javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    interpret(document, parsed) {
      const diagnostics = [...parsed.diagnostics]
      const applicationEntries =
        parsed.ast && parsed.diagnostics.length === 0
          ? discoverBootstrapEntries(
              parsed.ast,
              createSourceLocationResolver(document),
              ['createApp', 'createSSRApp'].map((name) => ({
                module: 'vue',
                name,
                minimumArguments: 1,
                completionMethod: 'mount',
                completionArguments: 1,
                configurationMethods: {
                  use: 1,
                  component: 2,
                  directive: 2,
                  provide: 2,
                  mixin: 1,
                },
              })),
              'Authored Vue application mounting',
              'vue',
              diagnostics,
            )
          : undefined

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
