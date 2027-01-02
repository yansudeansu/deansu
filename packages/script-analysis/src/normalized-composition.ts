import type { FrameworkAnalysisResult, MarkupElement, SourceDocument } from '@deansu/contracts'
import type { ScriptCompositionResult } from './composition.js'
import { attributeFrameworkFindings } from './provenance.js'

function attributeElement(frameworkId: string, element: MarkupElement): MarkupElement {
  return {
    ...element,
    frameworkId,
    children: element.children.map((child) => attributeElement(frameworkId, child)),
    ...(element.templateContent !== undefined
      ? {
          templateContent: element.templateContent.map((child) =>
            attributeElement(frameworkId, child),
          ),
        }
      : {}),
  }
}

export function normalizeScriptComposition(
  document: SourceDocument,
  composition: ScriptCompositionResult,
): FrameworkAnalysisResult {
  const { interpretations, importEvidence } = composition

  const diagnostics = [
    ...composition.diagnostics,
    ...interpretations.flatMap(({ result }) =>
      result.diagnostics.filter((diagnostic) => !composition.diagnostics.includes(diagnostic)),
    ),
  ]

  if (!importEvidence) {
    return {
      documentUri: document.uri,
      status: 'failed',
      diagnostics,
      classReferences: [],
      styleBlocks: [],
    }
  }

  function collect<T extends object>(
    select: (result: FrameworkAnalysisResult) => readonly T[] | undefined,
  ) {
    const available = interpretations.some(({ result }) => select(result) !== undefined)

    if (!available) return undefined

    return interpretations.flatMap(
      ({ frameworkId, result }) => attributeFrameworkFindings(frameworkId, select(result)) ?? [],
    )
  }

  const applicationEntries = collect((result) => result.applicationEntries)
  const componentDeclarations = collect((result) => result.componentDeclarations)
  const componentReferences = collect((result) => result.componentReferences)
  const inlineStyles = collect((result) => result.inlineStyles)
  const externalTemplateReferences = collect((result) => result.externalTemplateReferences)

  const elements = interpretations.some(({ result }) => result.elements !== undefined)
    ? interpretations.flatMap(({ frameworkId, result }) =>
        (result.elements ?? []).map((element) => attributeElement(frameworkId, element)),
      )
    : undefined

  return {
    documentUri: document.uri,
    status:
      diagnostics.length > 0 || interpretations.some(({ result }) => result.status !== 'complete')
        ? 'partial'
        : 'complete',
    diagnostics,
    classReferences: collect((result) => result.classReferences) ?? [],
    styleBlocks: collect((result) => result.styleBlocks) ?? [],
    moduleImports: importEvidence.moduleImports,
    ...(importEvidence.unresolvedDynamicImports !== undefined
      ? { unresolvedDynamicImports: importEvidence.unresolvedDynamicImports }
      : {}),
    externalStyleReferences: [
      ...importEvidence.externalStyleReferences,
      ...(collect((result) => result.externalStyleReferences) ?? []),
    ],
    ...(applicationEntries !== undefined ? { applicationEntries } : {}),
    ...(componentDeclarations !== undefined ? { componentDeclarations } : {}),
    ...(componentReferences !== undefined ? { componentReferences } : {}),
    ...(inlineStyles !== undefined ? { inlineStyles } : {}),
    ...(externalTemplateReferences !== undefined ? { externalTemplateReferences } : {}),
    ...(elements !== undefined ? { elements } : {}),
  }
}
