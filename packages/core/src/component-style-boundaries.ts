import type {
  SourceLocation,
  StyleBoundaryFindings,
  StyleScope,
  StylingAnalysisResult,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from './external-style-analysis.js'
import type { ImportedStyleAnalysis } from './imported-style-analysis.js'
import { snapshotLocation, snapshotScope } from './snapshot.js'
import { snapshotStyleBoundaryFindings } from './style-boundary-snapshot.js'
import { getSourceLocationKey, getStyleScopesKey, getStylingFindingsKey } from './style-identity.js'

export interface ComponentStyleBoundaryAnalysis {
  readonly component: SourceLocation
  readonly scopes: readonly StyleScope[]
  readonly result: StylingAnalysisResult
  readonly findings: StyleBoundaryFindings
}

/**
 * Collects framework boundary interpretations without losing their
 * component associations or contextual stylesheet identities.
 */
export function collectComponentStyleBoundaries(
  documents: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  externalStyles: readonly ExternalStyleAnalysis[],
  importedStyles: readonly ImportedStyleAnalysis[],
  registry: AdapterRegistry,
): readonly ComponentStyleBoundaryAnalysis[] {
  const frameworkAdapters = new Map<string, string>()
  const interpretations = new Map<string, ComponentStyleBoundaryAnalysis>()

  for (const analysis of documents) {
    if (analysis.kind === 'framework' && analysis.result.status !== 'failed') {
      frameworkAdapters.set(analysis.document.uri, analysis.adapterId)
    }
  }

  function collect(
    importerUri: string,
    component: SourceLocation | undefined,
    scopes: readonly StyleScope[],
    result: StylingAnalysisResult,
  ): void {
    if (component === undefined || result.status === 'failed') {
      return
    }

    const adapterId = frameworkAdapters.get(importerUri)

    if (adapterId === undefined) {
      return
    }

    const adapter = registry.get(adapterId)

    if (adapter?.kind !== 'framework' || !adapter.analyzeStyleBoundaries) {
      return
    }

    const key = JSON.stringify([
      getSourceLocationKey(component),
      getStylingFindingsKey(result),
      getStyleScopesKey(scopes),
    ])

    if (interpretations.has(key)) {
      return
    }

    interpretations.set(
      key,
      Object.freeze({
        component: snapshotLocation(component),
        scopes: Object.freeze(scopes.map((scope) => snapshotScope(scope))),
        result,
        findings: snapshotStyleBoundaryFindings(
          adapter.analyzeStyleBoundaries(result.rules, scopes),
        ),
      }),
    )
  }

  for (const { block, result } of embeddedStyles) {
    collect(block.location.uri, block.component, block.scopes, result)
  }

  for (const { importerUri, reference, result } of externalStyles) {
    collect(importerUri, reference.component, reference.scopes, result)
  }

  for (const { origin, result } of importedStyles) {
    const resource = origin.kind === 'embedded' ? origin.block : origin.reference

    collect(origin.importerUri, resource.component, resource.scopes, result)
  }

  return [...interpretations.values()]
}
