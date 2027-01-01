import type {
  ExternalTemplateAnalysisContext,
  ExternalTemplateAnalysisResult,
  ExternalTemplateReference,
  SourceDocument,
  SourceLocation,
} from '@deansu/contracts'
import type { ClassBindingScope } from './class-binding-scope.js'
import type { ExternalTemplateScopeStore } from './external-template-scope-evidence.js'
import { analyzeComponent } from './component-analysis.js'
import { discoverComponents } from './component.js'
import { parseAngularDocument } from './parser.js'
import { createAngularSource } from './source.js'
import { analyzeTemplate } from './template-analysis.js'
import { createExternalTemplateSource } from './template-source-mapping.js'

function sameLocation(left: SourceLocation, right: SourceLocation): boolean {
  return (
    left.uri === right.uri &&
    left.range.start.offset === right.range.start.offset &&
    left.range.end.offset === right.range.end.offset
  )
}

function resolveExternalClassBindingScope(
  reference: ExternalTemplateReference,
  context?: ExternalTemplateAnalysisContext,
  scopeEvidence?: ExternalTemplateScopeStore,
): ClassBindingScope {
  const importer = context?.importer

  if (
    importer === undefined ||
    (importer.languageId !== 'typescript' &&
      (scopeEvidence === undefined || importer.languageId !== 'typescriptreact')) ||
    importer.uri !== reference.component.uri ||
    importer.uri !== reference.location.uri
  ) {
    return 'unknown'
  }

  if (scopeEvidence !== undefined) {
    return scopeEvidence.resolve(importer, reference)
  }

  const parsed = parseAngularDocument(importer)

  if (parsed.ast === undefined || parsed.diagnostics.length > 0) {
    return 'unknown'
  }

  const source = createAngularSource(importer)
  const owners = discoverComponents(parsed.ast, source).filter((component) =>
    sameLocation(component.declaration.location, reference.component),
  )

  const owner = owners[0]

  if (owners.length !== 1 || owner === undefined) {
    return 'unknown'
  }

  const analysis = analyzeComponent(owner, source)
  const matchingReferences = analysis.externalTemplateReferences.filter(
    (candidate) =>
      candidate.specifier === reference.specifier &&
      sameLocation(candidate.location, reference.location) &&
      sameLocation(candidate.specifierLocation, reference.specifierLocation) &&
      sameLocation(candidate.component, reference.component),
  )

  return matchingReferences.length === 1 ? analysis.classBindingScope : 'unknown'
}

export function analyzeAngularExternalTemplate(
  document: SourceDocument,
  reference: ExternalTemplateReference,
  context?: ExternalTemplateAnalysisContext,
  scopeEvidence?: ExternalTemplateScopeStore,
): ExternalTemplateAnalysisResult {
  const languageId = document.languageId !== 'html' ? document.languageId : reference.languageId

  if (languageId !== undefined && languageId !== 'html') {
    return {
      documentUri: document.uri,
      status: 'failed',
      classReferences: [],
      diagnostics: [
        {
          code: 'angular-template-language-unsupported',
          severity: 'error',
          message: `Unsupported template language: ${languageId}`,
          source: 'angular',
          location: reference.location,
        },
      ],
    }
  }

  const source = createExternalTemplateSource(document)
  const analysis = analyzeTemplate(
    source,
    reference.component,
    resolveExternalClassBindingScope(reference, context, scopeEvidence),
  )

  return {
    documentUri: document.uri,
    status: analysis.status,
    classReferences: analysis.classReferences,
    ...(analysis.status !== 'failed'
      ? {
          elements: analysis.elements,
          componentReferences: analysis.componentReferences,
          inlineStyles: analysis.inlineStyles,
        }
      : {}),
    diagnostics: analysis.diagnostics,
  }
}
