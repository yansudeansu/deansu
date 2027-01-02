import type {
  EmbeddedStyleBlock,
  SourceDocument,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotStylingResult } from './analysis-snapshot.js'
import { analyzeDocument, type DocumentAnalysis } from './document-analysis.js'
import { projectEmbeddedStylingResult } from './embedded-style-projection.js'
import { createSourceLocationResolver } from './source.js'

export type EmbeddedStylingAdapterSelector = (
  document: SourceDocument,
  block: EmbeddedStyleBlock,
  frameworkAdapterId: string,
) => StylingAdapter | undefined

export interface EmbeddedStyleAnalysis {
  readonly block: EmbeddedStyleBlock
  readonly adapterId: string | null
  readonly result: StylingAnalysisResult
}

export interface EmbeddedStyleAnalysisOptions {
  readonly registry: AdapterRegistry
  readonly selectStylingAdapter?: EmbeddedStylingAdapterSelector
}

type FrameworkDocumentAnalysis = Extract<DocumentAnalysis, { readonly kind: 'framework' }>

function failedResult(
  document: SourceDocument,
  block: EmbeddedStyleBlock,
  code: string,
  message: string,
  severity: 'warning' | 'error',
): StylingAnalysisResult {
  return snapshotStylingResult({
    documentUri: document.uri,
    status: 'failed',
    diagnostics: [
      {
        code,
        message,
        severity,
        source: 'core',
        location: block.location,
      },
    ],
    rules: [],
    classDefinitions: [],
  })
}

async function analyzeBlock(
  analysis: FrameworkDocumentAnalysis,
  block: EmbeddedStyleBlock,
  options: EmbeddedStyleAnalysisOptions,
): Promise<EmbeddedStyleAnalysis> {
  const { document } = analysis
  let adapterId: string | null = null

  try {
    const { start, end } = block.location.range

    if (block.location.uri !== document.uri) {
      throw new Error('Embedded style block belongs to a different document')
    }

    createSourceLocationResolver(document)(start.offset, end.offset)

    const adapter =
      options.selectStylingAdapter?.(document, block, block.frameworkId ?? analysis.adapterId) ??
      options.registry.select(block.languageId, 'styling')

    if (!adapter) {
      return Object.freeze({
        block,
        adapterId,
        result: failedResult(
          document,
          block,
          'core-unsupported-embedded-language',
          `No styling adapter supports embedded language: ${block.languageId}`,
          'warning',
        ),
      })
    }

    adapterId = adapter.id

    const fragment: SourceDocument = Object.freeze({
      uri: `deansu-embedded:${encodeURIComponent(document.uri)}:${start.offset}:${end.offset}`,
      languageId: block.languageId,
      content: block.mappedContent?.value ?? document.content.slice(start.offset, end.offset),
    })

    const embedded = await analyzeDocument(fragment, adapter)

    if (embedded.kind !== 'styling') {
      throw new Error('Expected embedded styling analysis')
    }

    const projected = projectEmbeddedStylingResult(document, fragment, block, embedded.result)

    const result = snapshotStylingResult({
      ...projected,
      diagnostics: projected.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        location: diagnostic.location ?? block.location,
      })),
    })

    return Object.freeze({
      block,
      adapterId,
      result,
    })
  } catch (error) {
    return Object.freeze({
      block,
      adapterId,
      result: failedResult(
        document,
        block,
        'core-embedded-analysis-failed',
        error instanceof Error ? error.message : String(error),
        'error',
      ),
    })
  }
}

/**
 * Analyzes authored embedded stylesheets independently and projects
 * their normalized findings into the original framework document.
 */
export async function analyzeEmbeddedStyles(
  analysis: FrameworkDocumentAnalysis,
  options: EmbeddedStyleAnalysisOptions,
): Promise<readonly EmbeddedStyleAnalysis[]> {
  if (analysis.result.status === 'failed') {
    return Object.freeze([])
  }

  return Object.freeze(
    await Promise.all(
      analysis.result.styleBlocks.map((block) => analyzeBlock(analysis, block, options)),
    ),
  )
}
