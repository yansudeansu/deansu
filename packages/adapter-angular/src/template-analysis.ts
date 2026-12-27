import type {
  AnalysisDiagnostic,
  AnalysisStatus,
  ClassReference,
  MarkupElement,
  SourceLocation,
} from '@deansu/contracts'
import { createBindingIndex } from './binding-index.js'
import { extractClassReferences } from './class-reference.js'
import { discoverMarkup } from './markup.js'
import { parseAngularTemplate } from './template-parser.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularTemplateAnalysis {
  readonly status: AnalysisStatus
  readonly elements: readonly MarkupElement[]
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function analyzeTemplate(
  source: AngularTemplateSource,
  component?: SourceLocation,
): AngularTemplateAnalysis {
  const parsed = parseAngularTemplate(source)

  if (parsed.authored === undefined) {
    return {
      status: 'failed',
      elements: [],
      classReferences: [],
      diagnostics: parsed.diagnostics,
    }
  }

  const bindingIndex = createBindingIndex(parsed.transformed?.nodes ?? [])
  const markup = discoverMarkup(parsed.authored.rootNodes, source, bindingIndex, component)

  const classReferences: ClassReference[] = []
  const diagnostics: AnalysisDiagnostic[] = [...parsed.diagnostics]

  for (const { resolutions } of markup.evidence) {
    for (const resolution of resolutions) {
      const result = extractClassReferences(resolution, source, component)

      classReferences.push(...result.classReferences)
      diagnostics.push(...result.diagnostics)
    }
  }

  return {
    status: diagnostics.length === 0 ? 'complete' : 'partial',
    elements: markup.elements,
    classReferences,
    diagnostics,
  }
}
