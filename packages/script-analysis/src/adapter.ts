import { createSourceLocationResolver } from '@deansu/contracts'
import type { FrameworkAdapter } from '@deansu/contracts'
import { composeScriptAnalysis, type ScriptInterpreter } from './composition.js'
import { normalizeScriptComposition } from './normalized-composition.js'

/**
 * Creates a script adapter with explicitly configured framework interpreters.
 *
 * Shared script analysis does not depend on concrete framework packages.
 */
export function createScriptAdapter(interpreters: readonly ScriptInterpreter[]): FrameworkAdapter {
  const configured = [...interpreters]
  const ids = new Set<string>()

  for (const interpreter of configured) {
    if (ids.has(interpreter.id)) {
      throw new Error(`Duplicate script interpreter: ${interpreter.id}`)
    }

    ids.add(interpreter.id)
  }

  return {
    id: 'script',
    kind: 'framework',
    supportedLanguageIds: ['javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    getFrameworkCapabilities(frameworkId) {
      return configured.find((interpreter) => interpreter.id === frameworkId)
    },
    analyze(document) {
      const source = {
        location: createSourceLocationResolver(document),
        read(start: number, end: number) {
          return document.content.slice(start, end)
        },
      }

      return normalizeScriptComposition(
        document,
        composeScriptAnalysis(document, source, configured),
      )
    },
  }
}
