export { createAdapterRegistry, type AdapterRegistry } from './adapter-registry.js'
export {
  collectAnalysisFindings,
  type AnalysisClassFindings,
  type AnalysisComponentFindings,
  type AnalysisCustomPropertyFindings,
  type AnalysisFindings,
} from './analysis-findings.js'
export type { ClassIndexView, CustomPropertyIndexView } from './analysis-index-views.js'
export type { ClassDocumentFindings, NamedClassReference } from './class-findings.js'
export { createClassIndex, type ClassIndex } from './class-index.js'
export { traceColorInheritance, type ColorTraceStep } from './color-inheritance.js'
export {
  findPotentialComponentStyleOverrides,
  type PotentialComponentStyleOverride,
} from './component-overrides.js'
export {
  createComponentLookup,
  findComponentResources,
  findComponentStylingResults,
  resolveComponentOwner,
  type ComponentResources,
} from './component-ownership.js'
export {
  findComponentClassRelationships,
  findComponentConsumption,
  findComponentCustomPropertyDependencies,
  findComponentStylingFindings,
  type ComponentClassRelationship,
  type ComponentConsumption,
  type ComponentStylingFindings,
} from './component-relationships.js'
export type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
export type { CustomPropertyDocumentFindings } from './custom-property-findings.js'
export { createCustomPropertyIndex, type CustomPropertyIndex } from './custom-property-index.js'
export {
  analyzeCustomPropertyDependencies,
  traceCustomPropertyDependencies,
  type CustomPropertyDependencyAnalysis,
  type CustomPropertyDependencyTrace,
  type PotentialCustomPropertyCycle,
} from './custom-property-trace.js'
export {
  rankPropertyDeclarations,
  type DeclarationPriorityReason,
  type PropertyRanking,
} from './declaration-priority.js'
export type { DocumentAnalysis, DocumentAnalysisAdapter } from './document-analysis.js'
export {
  createDocumentAnalysisIndex,
  type DocumentAnalysisIndex,
  type DocumentAnalysisIndexOptions,
  type DocumentAnalysisUpdate,
} from './document-analysis-index.js'
export type {
  EmbeddedStyleAnalysis,
  EmbeddedStyleAnalysisOptions,
  EmbeddedStylingAdapterSelector,
} from './embedded-style-analysis.js'
export type {
  ExternalStyleAnalysis,
  ExternalStylingAdapterSelector,
} from './external-style-analysis.js'
export type { ExternalTemplateAnalysis } from './external-template-analysis.js'
export type {
  ImportedStyleAnalysis,
  ImportedStyleOrigin,
  ImportedStylingAdapterSelector,
  StylesheetImportOccurrence,
} from './imported-style-analysis.js'
export {
  createLocalResourceResolver,
  type LocalResourceResolverOptions,
  type ResourceUriNormalizer,
} from './local-resource-resolution.js'
export {
  createProjectAnalyzer,
  type ProjectAnalyzer,
  type ProjectAnalyzerOptions,
  type ProjectAnalysisResult,
  type ProjectAnalysisUpdate,
} from './project-analysis.js'
export type {
  ProjectResourceReference,
  ProjectResourceRelationship,
  ProjectResourceTarget,
} from './project-resources.js'
export type { ResourceAcquirer, ResourceAcquisitionResult } from './resource-acquisition.js'
export {
  resolveResource,
  type ResourceResolution,
  type ResourceSpecifierResolver,
  type ResourceSpecifierResolution,
} from './resource-resolution.js'
export {
  evaluateClassScopeCompatibility,
  type ClassScopeContext,
  type ScopeCompatibility,
} from './scope-compatibility.js'
export { matchSelectorPattern, type SelectorMatch } from './selector-match.js'
export { createSourceDocumentIndex, type SourceDocumentIndex } from './source-document-index.js'
export {
  createSourceLocationResolver,
  createSourcePositionResolver,
  offsetToPosition,
} from './source.js'
export {
  createEmbeddedSourceLocationMapper,
  createMappedSourceLocationMapper,
} from './source-mapping.js'
export { addSpecificities, compareSpecificities, maxSpecificity } from './specificity.js'
export {
  findPotentialBoundaryRelationships,
  type PotentialBoundaryRelationship,
} from './style-boundary.js'
export { detectPotentialStyleConflicts } from './style-conflict.js'
export { getComparablePropertyName } from './property-overlap.js'
export {
  getProjectStylesheetOrder,
  type OrderedStylesheetOccurrence,
  type ProjectStylesheetOrder,
  type ProjectStylesheetOrderSource,
  type StylesheetOrderStatus,
  type StylesheetRootOccurrence,
} from './stylesheet-order.js'
export {
  resolveStylesheetImports,
  type ResolvedStylesheet,
  type ResolvedStylesheetImport,
  type StylesheetImportDocument,
  type StylesheetImportResolution,
  type StylesheetSpecifierResolver,
} from './stylesheet-resolution.js'
export {
  getSourceLanguageId,
  getSourceLanguageIdFromExtension,
  type SourceLanguageId,
} from './source-language.js'
