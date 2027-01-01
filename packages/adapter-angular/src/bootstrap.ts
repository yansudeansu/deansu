import { createSourceLocationResolver } from '@deansu/contracts'
import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { discoverBootstrapEntries } from '@deansu/script-analysis'
import type { ScriptParseResult } from '@deansu/script-analysis'

export function discoverAngularBootstrap(
  document: SourceDocument,
  parsed: ScriptParseResult,
  diagnostics: AnalysisDiagnostic[],
) {
  if (!parsed.ast || parsed.diagnostics.length > 0) return undefined

  return discoverBootstrapEntries(
    parsed.ast,
    createSourceLocationResolver(document),
    [
      {
        module: '@angular/platform-browser',
        name: 'bootstrapApplication',
        minimumArguments: 1,
        promiseResult: true,
      },
      {
        module: '@angular/platform-browser-dynamic',
        name: 'platformBrowserDynamic',
        minimumArguments: 0,
        completionMethod: 'bootstrapModule',
        completionArguments: 1,
        identityOperation: 'completion',
        promiseResult: true,
      },
      {
        module: '@angular/platform-browser',
        name: 'platformBrowser',
        minimumArguments: 0,
        completionMethod: 'bootstrapModule',
        completionArguments: 1,
        identityOperation: 'completion',
        promiseResult: true,
      },
    ],
    'Authored Angular application or module bootstrap',
    'angular',
    diagnostics,
  )
}
