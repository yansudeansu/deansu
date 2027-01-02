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
export {
  traceContextualColorInheritance,
  type ContextualColorTraceStep,
} from './contextual-color-inheritance.js'
export {
  rankContextualPropertyDeclarations,
  type ContextualDeclarationCandidate,
  type ContextualPropertyRanking,
  type ContextualPriorityStatus,
} from './contextual-declaration-priority.js'
export type {
  ContextualEducationalConcept,
  ContextualEducationalReference,
} from './contextual-educational-references.js'
export {
  getContextualExplanationConcepts,
  getContextualExplanationEducationalReferences,
} from './contextual-explanation-concepts.js'
export { formatContextualExplanationEnglish } from './contextual-explanation-english.js'
export {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from './contextual-explanation.js'
export { explainContextualInheritance } from './contextual-inheritance-explanation.js'
export { collectContextualInlineStyles } from './contextual-inline-styles.js'
export { explainContextualPriority } from './contextual-priority-explanation.js'
export {
  collectContextualStylesheets,
  type ContextualStylesheetAssociation,
  type ContextualStylesheetOccurrence,
  type ContextualStylesheetOptions,
} from './contextual-stylesheets.js'
export {
  collectMarkupContexts,
  collectMarkupTargets,
  type MarkupContext,
  type MarkupTarget,
} from './markup-context.js'
export { getMarkupContextKey, getMarkupTargetKey } from './markup-context-identity.js'
export type { CustomPropertyDocumentFindings } from './custom-property-findings.js'
export {
  traceContextualCustomPropertyDefinitions,
  type ContextualCustomPropertyTraceReason,
  type ContextualCustomPropertyTraceStep,
  type ContextualCustomPropertyTraceOptions,
} from './contextual-custom-property-trace.js'
export {
  resolveContextualCustomPropertyReference,
  type ContextualCustomPropertyReferenceResolution,
  type ContextualCustomPropertyValueLimitation,
  type ContextualCustomPropertyValueOptions,
} from './contextual-custom-property-value.js'
export {
  substituteContextualPropertyValue,
  type ContextualPropertyValueLimitation,
  type ContextualPropertyValueResult,
} from './contextual-property-value.js'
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
  type StylesheetOrderLimitation,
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

export {
  discoverProjectApplications,
  remapApplicationEntryId,
  type ApplicationEntryId,
  type ProjectApplication,
  type ProjectApplicationDiscovery,
  type ProjectHtmlScriptRelationship,
} from './project-applications.js'

export type { ProjectModuleRelationship } from './project-module-relationships.js'
export {
  getProjectModuleStylesheetOrder,
  type ProjectModuleStylesheetOrder,
  type ProjectModuleStylesheetOccurrence,
  type ProjectModuleStylesheetOrderLimitation,
} from './project-module-stylesheet-order.js'

export {
  getContextualCustomPropertyRegistrationEvidence,
  type ContextualCustomPropertyRegistrationCandidate,
  type ContextualCustomPropertyRegistrationEvidence,
  type ContextualCustomPropertyRegistrationOptions,
} from './contextual-custom-property-registration.js'

export {
  interpretCustomPropertyRegistrationDescriptors,
  type CustomPropertyRegistrationDescriptorInterpretation,
  type CustomPropertyRegistrationDescriptorLimitation,
  type CustomPropertyRegistrationInitialValue,
  type SupportedCustomPropertyRegistrationSyntax,
} from './custom-property-registration-descriptors.js'

export {
  configurationFileName,
  maxConfigurationBytes,
  parseProjectConfiguration,
  type DiscoveryConfiguration,
  type ResourceConfiguration,
  type ProjectConfiguration,
} from './project-configuration.js'
