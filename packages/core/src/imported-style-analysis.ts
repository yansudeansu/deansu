import type {
  AnalysisDiagnostic,
  DocumentProvider,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  SourceDocument,
  StylesheetImport,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotDiagnostic, snapshotStylingResult } from './analysis-snapshot.js'
import { createContextualStyleCache, type ContextualStyleCache } from './contextual-style-cache.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from './external-style-analysis.js'
import { resolveResource, type ResourceSpecifierResolver } from './resource-resolution.js'
import { projectStylingScopes } from './style-scope-projection.js'
import { getStylesheetImportDiagnostic } from './stylesheet-import-eligibility.js'

/**
 * Identifies the authored framework context from which stylesheet
 * import expansion originates.
 */
export type ImportedStyleOrigin =
  | {
      readonly kind: 'embedded'
      readonly importerUri: string
      readonly block: EmbeddedStyleBlock
    }
  | {
      readonly kind: 'external'
      readonly importerUri: string
      readonly reference: ExternalStyleReference
    }

/**
 * Retains an individual authored import occurrence and its target.
 */
export interface StylesheetImportOccurrence {
  readonly importerUri: string
  readonly reference: StylesheetImport
  readonly targetUri: string
}

/**
 * Represents a stylesheet interpreted within an originating
 * framework styling context.
 */
export interface ImportedStyleAnalysis {
  readonly origin: ImportedStyleOrigin
  readonly importChain: readonly StylesheetImportOccurrence[]
  readonly targetUri: string
  readonly adapterId: string | null
  readonly result: StylingAnalysisResult
}

/**
 * Selects a styling adapter for an imported source document within
 * its originating framework context.
 *
 * Returning undefined delegates selection to the adapter registry.
 */
export type ImportedStylingAdapterSelector = (
  origin: ImportedStyleOrigin,
  importChain: readonly StylesheetImportOccurrence[],
  target: SourceDocument,
  frameworkAdapterId: string,
) => StylingAdapter | undefined

export interface ImportedStyleAnalysisOptions {
  readonly registry: AdapterRegistry
  readonly provider: DocumentProvider
  readonly resolveSpecifier: ResourceSpecifierResolver
  readonly prepareResource?: (specifier: string, importerUri: string) => Promise<void>
  readonly selectStylingAdapter?: ImportedStylingAdapterSelector
}

interface ImportedStyleExpansion {
  readonly styles: readonly ImportedStyleAnalysis[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

const maxOccurrences = 1024

/**
 * Expands supported stylesheet imports within authored framework contexts.
 *
 * Expansion preserves individual occurrences without modifying standalone
 * document findings. Resource preparation is delegated to the optional hook.
 */
export async function analyzeImportedStyles(
  analyses: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  externalStyles: readonly ExternalStyleAnalysis[],
  options: ImportedStyleAnalysisOptions,
  cache: ContextualStyleCache = createContextualStyleCache(),
): Promise<ImportedStyleExpansion> {
  const available = new Map(analyses.map((analysis) => [analysis.document.uri, analysis]))

  const styles: ImportedStyleAnalysis[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  let occurrences = 0
  let limitReported = false

  function report(code: string, message: string, reference: StylesheetImport): void {
    diagnostics.push(
      snapshotDiagnostic({
        code,
        message,
        severity: 'warning',
        source: 'core',
        location: reference.location,
      }),
    )
  }

  async function visit(
    origin: ImportedStyleOrigin,
    frameworkAdapterId: string,
    importerUri: string,
    imports: readonly StylesheetImport[],
    chain: readonly StylesheetImportOccurrence[],
    active: Set<string>,
  ): Promise<void> {
    for (const reference of imports) {
      const diagnostic = getStylesheetImportDiagnostic(reference)

      if (diagnostic) {
        diagnostics.push(snapshotDiagnostic(diagnostic))
        continue
      }

      if (occurrences >= maxOccurrences) {
        if (!limitReported) {
          report(
            'core-contextual-import-limit',
            'Contextual stylesheet import expansion limit reached',
            reference,
          )

          limitReported = true
        }

        return
      }

      if (options.prepareResource) {
        await options.prepareResource(reference.specifier, importerUri)
      }

      const resolution = resolveResource(
        reference.specifier,
        importerUri,
        options.provider,
        options.resolveSpecifier,
      )

      if (resolution.kind !== 'resolved') {
        report(
          'core-contextual-import-' + resolution.kind,
          'Cannot resolve contextual import: ' + reference.specifier,
          reference,
        )
        continue
      }

      const target = resolution.document

      if (active.has(target.uri)) {
        report(
          'core-contextual-import-cycle',
          'Potential contextual import cycle: ' + [...active, target.uri].join(' → '),
          reference,
        )
        continue
      }

      occurrences += 1

      const importChain = Object.freeze([
        ...chain,
        Object.freeze({
          importerUri,
          reference,
          targetUri: target.uri,
        }),
      ])

      let adapterId: string | null = null
      let result: StylingAnalysisResult

      try {
        const standaloneAdapter = options.registry.select(target.languageId, 'styling')

        const adapter =
          options.selectStylingAdapter?.(origin, importChain, target, frameworkAdapterId) ??
          standaloneAdapter

        if (!adapter) {
          report(
            'core-unsupported-imported-style-language',
            'No styling adapter supports imported language: ' + target.languageId,
            reference,
          )
          continue
        }

        adapterId = adapter.id

        const standalone = available.get(target.uri)

        const authored =
          adapter === standaloneAdapter &&
          standalone?.kind === 'styling' &&
          standalone.adapterId === adapter.id
            ? standalone.result
            : await cache.analyze(target, adapter)

        const scopes = origin.kind === 'embedded' ? origin.block.scopes : origin.reference.scopes

        const projected = projectStylingScopes(authored, scopes)

        result = snapshotStylingResult({
          ...projected,
          diagnostics: projected.diagnostics.map((diagnostic) => ({
            ...diagnostic,
            location: diagnostic.location ?? reference.location,
          })),
        })
      } catch (error) {
        result = snapshotStylingResult({
          documentUri: target.uri,
          status: 'failed',
          diagnostics: [
            {
              code: 'core-imported-style-analysis-failed',
              message: error instanceof Error ? error.message : String(error),
              severity: 'error',
              source: 'core',
              location: reference.location,
            },
          ],
          rules: [],
          classDefinitions: [],
        })
      }

      styles.push(
        Object.freeze({
          origin,
          importChain,
          targetUri: target.uri,
          adapterId,
          result,
        }),
      )

      if (result.status === 'failed') {
        continue
      }

      active.add(target.uri)

      await visit(origin, frameworkAdapterId, target.uri, result.imports ?? [], importChain, active)

      active.delete(target.uri)
    }
  }

  for (const embedded of embeddedStyles) {
    if (embedded.result.status === 'failed') {
      continue
    }

    // Shared resource relationships retain the authored resolution diagnostic.
    if (embedded.block.resolutionLimitation !== undefined) {
      continue
    }

    const importerUri = embedded.block.location.uri
    const importer = available.get(importerUri)

    if (importer?.kind !== 'framework') {
      continue
    }

    await visit(
      Object.freeze({
        kind: 'embedded',
        importerUri,
        block: embedded.block,
      }),
      embedded.block.frameworkId ?? importer.adapterId,
      importerUri,
      embedded.result.imports ?? [],
      [],
      new Set([importerUri]),
    )
  }

  for (const external of externalStyles) {
    if (external.result.status === 'failed') {
      continue
    }

    const importer = available.get(external.importerUri)

    if (importer?.kind !== 'framework') {
      continue
    }

    await visit(
      Object.freeze({
        kind: 'external',
        importerUri: external.importerUri,
        reference: external.reference,
      }),
      external.reference.frameworkId ?? importer.adapterId,
      external.targetUri,
      external.result.imports ?? [],
      [],
      new Set([external.importerUri, external.targetUri]),
    )
  }

  return Object.freeze({
    styles: Object.freeze(styles),
    diagnostics: Object.freeze(diagnostics),
  })
}
