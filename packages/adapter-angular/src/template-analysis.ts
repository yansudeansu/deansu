import type {
  AnalysisDiagnostic,
  AnalysisStatus,
  ClassReference,
  ComponentReference,
  InlineStyleFinding,
  MarkupElement,
  SourceLocation,
} from '@deansu/contracts'
import type { ClassBindingScope } from './class-binding-scope.js'
import { createBindingIndex } from './binding-index.js'
import { extractClassReferences } from './class-reference.js'
import { discoverMarkup } from './markup.js'
import { parseAngularTemplate } from './template-parser.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularTemplateAnalysis {
  readonly status: AnalysisStatus
  readonly elements: readonly MarkupElement[]
  readonly classReferences: readonly ClassReference[]
  readonly componentReferences: readonly ComponentReference[]
  readonly inlineStyles: readonly InlineStyleFinding[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function analyzeTemplate(
  source: AngularTemplateSource,
  component?: SourceLocation,
  classBindingScope: ClassBindingScope = 'unknown',
): AngularTemplateAnalysis {
  const parsed = parseAngularTemplate(source)

  if (parsed.authored === undefined) {
    return {
      status: 'failed',
      elements: [],
      classReferences: [],
      componentReferences: [],
      inlineStyles: [],
      diagnostics: parsed.diagnostics,
    }
  }

  const bindingIndex = createBindingIndex(parsed.transformed?.nodes ?? [])
  const markup = discoverMarkup(
    parsed.authored.rootNodes,
    source,
    bindingIndex,
    component,
    classBindingScope,
  )

  const classReferences: ClassReference[] = []
  const diagnostics: AnalysisDiagnostic[] = [...parsed.diagnostics]

  for (const { resolutions, classBindingScope, staticClassPrefix } of markup.evidence) {
    for (const resolution of resolutions) {
      const result = extractClassReferences(
        resolution,
        source,
        component,
        classBindingScope,
        staticClassPrefix,
      )

      classReferences.push(...result.classReferences)
      diagnostics.push(...result.diagnostics)
    }
  }

  return {
    status: diagnostics.length === 0 ? 'complete' : 'partial',
    elements: markup.elements,
    classReferences,
    componentReferences: markup.componentReferences,
    inlineStyles: markup.inlineStyles,
    diagnostics,
  }
}
