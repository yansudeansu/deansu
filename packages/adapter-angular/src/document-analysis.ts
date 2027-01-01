import type {
  AnalysisDiagnostic,
  ClassReference,
  ComponentDeclaration,
  ComponentReference,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateReference,
  FrameworkAnalysisResult,
  InlineStyleFinding,
  MarkupElement,
  SourceDocument,
} from '@deansu/contracts'
import { discoverLocalModuleImports, discoverStyleImports } from '@deansu/adapter-utils'
import { analyzeComponent } from './component-analysis.js'
import { discoverComponents } from './component.js'
import { parseAngularDocument } from './parser.js'
import { createAngularSource } from './source.js'
import { analyzeTemplate } from './template-analysis.js'
import { createInlineTemplateSource } from './template-source-mapping.js'

export function analyzeAngularDocument(document: SourceDocument): FrameworkAnalysisResult {
  const parsed = parseAngularDocument(document)

  if (parsed.ast === undefined) {
    return {
      documentUri: document.uri,
      status: 'failed',
      classReferences: [],
      styleBlocks: [],
      diagnostics: parsed.diagnostics,
    }
  }

  const source = createAngularSource(document)
  const components = discoverComponents(parsed.ast, source)

  const componentDeclarations: ComponentDeclaration[] = []
  const componentReferences: ComponentReference[] = []
  const classReferences: ClassReference[] = []
  const elements: MarkupElement[] = []
  const inlineStyles: InlineStyleFinding[] = []
  const styleBlocks: EmbeddedStyleBlock[] = []
  const externalStyleReferences: ExternalStyleReference[] = [
    ...discoverStyleImports(parsed.ast, source),
  ]
  const externalTemplateReferences: ExternalTemplateReference[] = []
  const diagnostics: AnalysisDiagnostic[] = [...parsed.diagnostics]

  let inlineTemplateCount = 0
  let availableTemplateCount = 0

  for (const component of components) {
    const analysis = analyzeComponent(component, source)

    componentDeclarations.push(analysis.declaration)
    styleBlocks.push(...analysis.styleBlocks)
    externalStyleReferences.push(...analysis.externalStyleReferences)
    externalTemplateReferences.push(...analysis.externalTemplateReferences)
    diagnostics.push(...analysis.diagnostics)

    if (analysis.inlineTemplate === undefined) {
      continue
    }

    inlineTemplateCount += 1

    const templateSource = createInlineTemplateSource(document, analysis.inlineTemplate)
    const template = analyzeTemplate(
      templateSource,
      analysis.declaration.location,
      analysis.classBindingScope,
    )

    diagnostics.push(...template.diagnostics)

    if (template.status === 'failed') {
      continue
    }

    availableTemplateCount += 1
    classReferences.push(...template.classReferences)
    componentReferences.push(...template.componentReferences)
    elements.push(...template.elements)
    inlineStyles.push(...template.inlineStyles)
  }

  return {
    documentUri: document.uri,
    status: diagnostics.length === 0 ? 'complete' : 'partial',
    classReferences,
    componentDeclarations,
    styleBlocks,
    externalStyleReferences,
    moduleImports: discoverLocalModuleImports(parsed.ast, source),
    externalTemplateReferences,
    ...(inlineTemplateCount === 0 || availableTemplateCount > 0
      ? { elements, componentReferences, inlineStyles }
      : {}),
    diagnostics,
  }
}
