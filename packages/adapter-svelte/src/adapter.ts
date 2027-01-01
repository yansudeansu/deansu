import { discoverLocalModuleImports, discoverStyleImports } from '@deansu/adapter-utils'
import type {
  AnalysisDiagnostic,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  InlineStyleFinding,
  SourceDocument,
} from '@deansu/contracts'
import { discoverComponentReferences } from './component-reference.js'
import { normalizeElements } from './element.js'
import { parseSvelteDocument } from './parser.js'
import { extractClassReferences } from './reference.js'
import { createSvelteSource } from './source.js'
import { discoverStyles } from './style-block.js'
import { analyzeSvelteStyleBoundaries } from './style-boundary.js'

function failedResult(
  document: SourceDocument,
  diagnostics: readonly AnalysisDiagnostic[],
): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'failed',
    diagnostics,
    classReferences: [],
    styleBlocks: [],
  }
}

/**
 * Creates a framework adapter for Svelte components.
 */
export function createSvelteAdapter(): FrameworkAdapter {
  return {
    id: 'svelte',
    kind: 'framework',
    analyzeStyleBoundaries: analyzeSvelteStyleBoundaries,
    supportedLanguageIds: ['svelte'],
    analyze(document): FrameworkAnalysisResult {
      if (document.languageId !== 'svelte') {
        return failedResult(document, [
          {
            code: 'svelte-unsupported-language',
            severity: 'error',
            message: `Unsupported language: ${document.languageId}`,
            source: 'svelte',
          },
        ])
      }

      const diagnostics: AnalysisDiagnostic[] = []

      try {
        const parsed = parseSvelteDocument(document)

        diagnostics.push(...parsed.diagnostics)

        if (!parsed.root) {
          return failedResult(document, diagnostics)
        }

        const source = createSvelteSource(document)
        const { root } = parsed
        const inlineStyles: InlineStyleFinding[] = []

        const elements = normalizeElements(
          root.fragment,
          source,
          root.options?.namespace ?? 'html',
          Boolean(root.css),
          false,
          false,
          false,
          false,
          inlineStyles,
        )
        const references = extractClassReferences(root.fragment, source)
        const styleBlocks = discoverStyles(root, source)
        const externalStyleReferences = [root.module, root.instance]
          .flatMap((script) =>
            script ? discoverStyleImports({ program: script.content }, source) : [],
          )
          .sort(
            (left, right) => left.location.range.start.offset - right.location.range.start.offset,
          )

        diagnostics.push(...references.diagnostics)

        return {
          documentUri: document.uri,
          status: diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics,
          elements,
          inlineStyles,
          classReferences: references.classReferences,
          componentDeclarations: [
            {
              location: source.component,
              evidence: {
                kind: 'source',
                reason: 'Authored Svelte component',
                locations: [source.component],
              },
            },
          ],
          componentReferences: discoverComponentReferences(root.fragment, source),
          styleBlocks,
          externalStyleReferences,
          moduleImports: [root.module, root.instance]
            .flatMap((script) =>
              script ? discoverLocalModuleImports({ program: script.content }, source) : [],
            )
            .sort(
              (left, right) => left.location.range.start.offset - right.location.range.start.offset,
            ),
        }
      } catch (error) {
        return failedResult(document, [
          ...diagnostics,
          {
            code: 'svelte-analysis-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'svelte',
          },
        ])
      }
    },
  }
}

export const svelteAdapter = createSvelteAdapter()
