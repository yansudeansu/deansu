import { discoverBootstrapEntries } from '@deansu/script-analysis'
import type { ScriptParseResult } from '@deansu/script-analysis'
import type { AnalysisDiagnostic } from '@deansu/contracts'
import type { ReactSource } from './source.js'

export function discoverReactBootstrap(
  parsed: ScriptParseResult,
  source: ReactSource,
  diagnostics: AnalysisDiagnostic[],
) {
  if (!parsed.ast || parsed.diagnostics.length > 0) return undefined

  const entries = discoverBootstrapEntries(
    parsed.ast,
    source.location,
    [
      {
        module: 'react-dom/client',
        name: 'createRoot',
        minimumArguments: 1,
        completionMethod: 'render',
        completionArguments: 1,
      },
      {
        module: 'react-dom/client',
        name: 'hydrateRoot',
        minimumArguments: 2,
      },
    ],
    'Authored React root rendering or hydration',
    'react',
    diagnostics,
  )

  return entries
}
