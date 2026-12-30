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
} from './custom-property.js'
export type { StyleDeclaration } from './declaration.js'
export type { AnalysisDiagnostic, DiagnosticSeverity } from './diagnostic.js'
export type { DocumentProvider } from './document-provider.js'
export type { AnalysisEvidence } from './evidence.js'
export type {
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateAnalysisResult,
  ExternalTemplateAnalyzer,
  ExternalTemplateReference,
  FrameworkAdapter,
  FrameworkAnalysisResult,
} from './framework-adapter.js'
export type {
  InlineStyleFinding,
  InlineStyleProperty,
  UnresolvedInlineStyle,
} from './inline-style.js'
export type { LanguageId } from './language.js'
export type { MarkupAttribute, MarkupDynamicAttribute, MarkupElement } from './markup.js'
export type { StyleProvenance } from './provenance.js'
export type { ClassDefinition, ClassReference, ClassReferenceRelationship } from './reference.js'
export type { ResourceResolutionLimitation, ResourceResolutionMode } from './resource.js'
export type { StyleLayer, StyleNestingContext, StyleRule } from './rule.js'
export type {
  SelectorArgument,
  SelectorAttribute,
  SelectorCombinator,
  SelectorCompound,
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
export type { StylingAdapter, StylingAnalysisResult } from './styling-adapter.js'
export type { StylesheetImport } from './stylesheet-import.js'
