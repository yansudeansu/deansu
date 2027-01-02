import {
  classifyStylesheetImport,
  createDynamicImportReference,
  createUnresolvedDynamicImport,
  discoverLocalModuleImports,
  discoverStyleImports,
  isLocalModuleSpecifier,
} from '@deansu/adapter-utils'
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
        const scriptImports = [root.module, root.instance].flatMap((script) => {
          if (!script) return []

          const ast = { program: script.content }
          const moduleImports = [...discoverLocalModuleImports(ast, source)]
          const externalStyleReferences = [...discoverStyleImports(ast, source)]
          const unresolvedDynamicImports: NonNullable<
            ReturnType<typeof createUnresolvedDynamicImport>
          >[] = []

          function visit(value: unknown): void {
            if (value === null || typeof value !== 'object') return

            if (Array.isArray(value)) {
              value.forEach(visit)
              return
            }

            const node = value as Record<string, unknown>

            if (node.type === 'ImportExpression') {
              const argument = node.source as Record<string, unknown> | undefined

              if (argument !== undefined && argument !== null) {
                let specifier: string | undefined

                if (argument.type === 'Literal' && typeof argument.value === 'string') {
                  specifier = argument.value
                } else if (
                  argument.type === 'TemplateLiteral' &&
                  Array.isArray(argument.expressions) &&
                  argument.expressions.length === 0 &&
                  Array.isArray(argument.quasis)
                ) {
                  const cooked: unknown = argument.quasis[0]?.value?.cooked

                  if (typeof cooked === 'string') specifier = cooked
                }

                const request = {
                  ...(typeof node.start === 'number' ? { start: node.start } : {}),
                  ...(typeof node.end === 'number' ? { end: node.end } : {}),
                  source: {
                    ...(typeof argument.start === 'number' ? { start: argument.start } : {}),
                    ...(typeof argument.end === 'number' ? { end: argument.end } : {}),
                  },
                }

                const reference = createDynamicImportReference(request, specifier, source)

                if (specifier === undefined) {
                  const unresolved = createUnresolvedDynamicImport(request, source)

                  if (unresolved !== undefined) unresolvedDynamicImports.push(unresolved)
                }

                if (reference !== undefined) {
                  const stylesheet = classifyStylesheetImport(reference)

                  if (stylesheet !== undefined) {
                    externalStyleReferences.push(stylesheet)
                  } else if (isLocalModuleSpecifier(reference.specifier)) {
                    moduleImports.push(reference)
                  }
                }
              }
            }

            for (const [key, child] of Object.entries(node)) {
              if (key !== 'loc' && key !== 'parent') visit(child)
            }
          }

          visit(script.content)

          return [{ moduleImports, externalStyleReferences, unresolvedDynamicImports }]
        })

        const externalStyleReferences = scriptImports
          .flatMap(({ externalStyleReferences }) => externalStyleReferences)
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
          ...(() => {
            const unresolvedDynamicImports = scriptImports
              .flatMap(({ unresolvedDynamicImports }) => unresolvedDynamicImports)
              .sort(
                (left, right) =>
                  left.location.range.start.offset - right.location.range.start.offset,
              )

            return unresolvedDynamicImports.length > 0 ? { unresolvedDynamicImports } : {}
          })(),
          moduleImports: scriptImports
            .flatMap(({ moduleImports }) => moduleImports)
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
