export type { AdapterAnalysisResult, AdapterMetadata, AnalysisStatus } from './adapter.js'
export type { ComponentDeclaration, ComponentReference } from './component.js'
export type {
  StyleCondition,
  StyleScope,
  StylesheetApplicability,
  StylesheetLimitation,
} from './context.js'
export type {
  CustomPropertyContext,
  CustomPropertyDefinition,
  CustomPropertyDependency,
  CustomPropertyFallback,
  CustomPropertyFindings,
  CustomPropertyReference,
  CustomPropertyRegistration,
  CustomPropertyRegistrationDescriptor,
  CustomPropertyRegistrationFindings,
} from './custom-property.js'
export type { CssWideKeyword, DeclarationValueEvidence, StyleDeclaration } from './declaration.js'
export type { AnalysisDiagnostic, DiagnosticSeverity } from './diagnostic.js'
export type { DocumentProvider } from './document-provider.js'
export type { AnalysisEvidence } from './evidence.js'
export type {
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateAnalysisContext,
  ExternalTemplateAnalysisResult,
  ExternalTemplateAnalyzer,
  ExternalTemplateReference,
  FrameworkAdapter,
  ApplicationEntryEvidence,
  FrameworkAnalysisResult,
  ModuleImportReference,
  UnresolvedDynamicImport,
  HtmlScriptReference,
} from './framework-adapter.js'
export type {
  InlineStyleContent,
  InlineStyleDeclarationInput,
  InlineStyleDeclarationInputs,
  InlineStyleFinding,
  InlineStyleProperty,
  UnresolvedInlineStyle,
} from './inline-style.js'
export type { LanguageId } from './language.js'
export type {
  MarkupAttribute,
  MarkupAttributeEvidence,
  MarkupAttributesEvidence,
  MarkupClassEvidence,
  MarkupElementIdentity,
  MarkupStructuralEvidence,
  MarkupDynamicAttribute,
  MarkupElement,
} from './markup.js'
export type { StyleProvenance } from './provenance.js'
export type { ClassDefinition, ClassReference, ClassReferenceRelationship } from './reference.js'
export type { ResourceResolutionLimitation, ResourceResolutionMode } from './resource.js'
export type { StyleLayer, StyleNestingContext, StyleRule } from './rule.js'
export type {
  SelectorArgument,
  SelectorAttribute,
  SelectorAttributeCaseSensitivity,
  SelectorAttributeOperator,
  SelectorAttributeTest,
  SelectorCombinator,
  SelectorCompound,
  SelectorFunctionalTest,
  SelectorSiblingSelection,
  SelectorStructuralConstraint,
  SelectorStructuralTest,
  SelectorPseudo,
  SelectorSpecificity,
  SelectorSubject,
  SelectorTest,
  StyleSelector,
} from './selector.js'
export type {
  MappedSourceContent,
  SourceDocument,
  SourceDocumentProvenance,
  SourceLocation,
  SourceOffsetRange,
  SourcePosition,
  SourceRange,
} from './source.js'
export type {
  ScopeAttributeCandidate,
  SelectorBoundary,
  StyleBoundaryFindings,
} from './style-boundary.js'
export type {
  PotentialStyleConflict,
  StyleConflictCandidate,
  StyleConflictComparison,
  StyleConflictConditionOverlap,
} from './style-conflict.js'
export type {
  DeclarationListAnalysisResult,
  StylingAdapter,
  StylingAnalysisResult,
} from './styling-adapter.js'
export type { StylesheetImport } from './stylesheet-import.js'
export type { FrameworkProvenance } from './framework-provenance.js'

export {
  offsetToPosition,
  createSourcePositionResolver,
  createSourceLocationResolver,
} from './source-location.js'

export type { FrameworkCapabilities } from './framework-adapter.js'
