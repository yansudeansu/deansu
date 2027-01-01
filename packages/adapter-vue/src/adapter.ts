import type {
  AnalysisDiagnostic,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  InlineStyleFinding,
  SourceDocument,
} from '@deansu/contracts'
import { discoverComponentReferences } from './component-reference.js'
import { normalizeElements } from './element.js'
import { createVueExternalTemplateAnalyzer } from './external-template.js'
import { parseVueDocument } from './parser.js'
import { extractClassReferences } from './reference.js'
import { discoverLocalModuleImports, discoverStyleImports } from '@deansu/adapter-utils'
import { parseVueScripts } from './script.js'
import { createVueSource } from './source.js'
import { discoverStyles } from './style-block.js'
import { discoverTemplates } from './template.js'
import { analyzeVueStyleBoundaries } from './style-boundary.js'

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
 * Creates a framework adapter for Vue single-file components.
 */
export function createVueAdapter(): FrameworkAdapter {
  return {
    id: 'vue',
    kind: 'framework',
    analyzeStyleBoundaries: analyzeVueStyleBoundaries,
    supportedLanguageIds: ['vue'],
    externalTemplates: createVueExternalTemplateAnalyzer(),
    analyze(document): FrameworkAnalysisResult {
      if (document.languageId !== 'vue') {
        return failedResult(document, [
          {
            code: 'vue-unsupported-language',
            severity: 'error',
            message: `Unsupported language: ${document.languageId}`,
            source: 'vue',
          },
        ])
      }

      const parsed = parseVueDocument(document)

      if (!parsed.descriptor || !parsed.root) {
        return failedResult(document, parsed.diagnostics)
      }

      const { descriptor, root } = parsed

      if (
        parsed.diagnostics.length > 0 &&
        !descriptor.template &&
        !descriptor.script &&
        !descriptor.scriptSetup &&
        descriptor.styles.length === 0
      ) {
        return failedResult(document, parsed.diagnostics)
      }

      try {
        const source = createVueSource(document)
        const component = source.location(0, descriptor.source.length)
        const diagnostics = [...parsed.diagnostics]
        const template = descriptor.template
        const styles = discoverStyles(descriptor, root, source)
        const scripts = parseVueScripts(descriptor, source)
        const externalStyleReferences = [
          ...styles.externalStyleReferences,
          ...scripts.scripts.flatMap(({ ast, source }) => discoverStyleImports(ast, source)),
        ].sort(
          (left, right) => left.location.range.start.offset - right.location.range.start.offset,
        )
        const templates = discoverTemplates(descriptor, root, source, component)

        const hasExternalTemplate = template !== null && Object.hasOwn(template.attrs, 'src')

        if (!hasExternalTemplate) {
          if (template?.lang && template.lang !== 'html') {
            diagnostics.push({
              code: 'vue-template-language-unsupported',
              severity: 'warning',
              message: `Unsupported template language: ${template.lang}`,
              source: 'vue',
              location: source.location(template.loc.start.offset, template.loc.end.offset),
            })
          } else if (template && !template.ast) {
            diagnostics.push({
              code: 'vue-template-structure-unavailable',
              severity: 'warning',
              message: 'Unable to discover the Vue template structure',
              source: 'vue',
              location: source.location(template.loc.start.offset, template.loc.end.offset),
            })
          }
        }

        const inlineStyles: InlineStyleFinding[] = []

        const elements = !template
          ? []
          : hasExternalTemplate || (template.lang && template.lang !== 'html') || !template.ast
            ? undefined
            : normalizeElements(
                template.ast.children,
                source,
                component,
                false,
                false,
                false,
                false,
                inlineStyles,
              )

        const references = extractClassReferences(elements ?? [], source)

        diagnostics.push(
          ...templates.diagnostics,
          ...references.diagnostics,
          ...styles.diagnostics,
          ...scripts.diagnostics,
        )

        return {
          documentUri: document.uri,
          status: diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics,
          ...(elements !== undefined ? { elements, inlineStyles } : {}),
          classReferences: references.classReferences.map((reference) => ({
            ...reference,
            component,
          })),
          componentDeclarations: [
            {
              location: component,
              evidence: {
                kind: 'source',
                reason: 'Authored Vue single-file component',
                locations: [component],
              },
            },
          ],
          componentReferences:
            elements !== undefined && template?.ast
              ? discoverComponentReferences(template.ast.children, source, component)
              : [],
          styleBlocks: styles.styleBlocks,
          externalStyleReferences,
          moduleImports: scripts.scripts
            .flatMap(({ ast, source }) => discoverLocalModuleImports(ast, source))
            .sort(
              (left, right) => left.location.range.start.offset - right.location.range.start.offset,
            ),
          externalTemplateReferences: templates.externalTemplateReferences,
        }
      } catch (error) {
        return failedResult(document, [
          ...parsed.diagnostics,
          {
            code: 'vue-analysis-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'vue',
          },
        ])
      }
    },
  }
}

export const vueAdapter = createVueAdapter()
