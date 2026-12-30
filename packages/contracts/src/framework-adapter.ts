import type { AdapterAnalysisResult, AdapterMetadata } from './adapter.js'
import type { ComponentDeclaration, ComponentReference } from './component.js'
import type { StyleScope, StylesheetApplicability } from './context.js'
import type { InlineStyleFinding } from './inline-style.js'
import type { LanguageId } from './language.js'
import type { ClassReference } from './reference.js'
import type { ResourceResolutionLimitation, ResourceResolutionMode } from './resource.js'
import type { MappedSourceContent, SourceDocument, SourceLocation } from './source.js'
import type { MarkupElement } from './markup.js'
import type { StyleRule } from './rule.js'
import type { StyleBoundaryFindings } from './style-boundary.js'

/**
 * Represents a stylesheet embedded within a source document.
 */
export interface EmbeddedStyleBlock {
  /** Authored stylesheet applicability evidence, when available. */
  readonly applicability?: StylesheetApplicability

  /** Limitation affecting resource resolution originating within this block. */
  readonly resolutionLimitation?: ResourceResolutionLimitation

  readonly languageId: LanguageId

  /**
   * Identifies the stylesheet content within the original document,
   * excluding surrounding markup or delimiters.
   */
  readonly location: SourceLocation

  /**
   * Decoded stylesheet content when it differs from the authored source.
   *
   * Mapping offsets are relative to the start of the block location.
   * Undefined indicates unchanged contiguous source content.
   */
  readonly mappedContent?: MappedSourceContent

  /** Location of the owning component, when known. */
  readonly component?: SourceLocation

  /**
   * Additional styling scopes established by the surrounding component.
   */
  readonly scopes: readonly StyleScope[]
}

/**
 * An authored external stylesheet reference.
 *
 * The target remains unresolved and may refer to a local or external resource.
 */
export interface ExternalStyleReference {
  /** Authored stylesheet applicability evidence, when available. */
  readonly applicability?: StylesheetApplicability

  /** Limitation preventing resolution of the referenced stylesheet. */
  readonly resolutionLimitation?: ResourceResolutionLimitation

  /**
   * Authored resolution semantics, when established by the adapter.
   *
   * Undefined retains the consumer's existing resolution policy.
   */
  readonly resolutionMode?: ResourceResolutionMode

  readonly specifier: string
  readonly languageId?: LanguageId

  /** Location of the complete authored reference. */
  readonly location: SourceLocation

  /** Location of the authored specifier, excluding surrounding quotes. */
  readonly specifierLocation: SourceLocation

  /** Location of the owning component, when known. */
  readonly component?: SourceLocation

  readonly scopes: readonly StyleScope[]
}

/**
 * An authored external template reference.
 *
 * The target remains unresolved and retains its component association.
 */
export interface ExternalTemplateReference {
  readonly specifier: string
  readonly languageId?: LanguageId

  /** Location of the complete authored reference. */
  readonly location: SourceLocation

  /** Location of the authored specifier, excluding surrounding quotes. */
  readonly specifierLocation: SourceLocation

  /** Location of the component that owns the template. */
  readonly component: SourceLocation
}

/**
 * Represents normalized findings produced by a framework adapter.
 */
export interface FrameworkAnalysisResult extends AdapterAnalysisResult {
  readonly classReferences: readonly ClassReference[]
  readonly styleBlocks: readonly EmbeddedStyleBlock[]

  /** Undefined when component declaration discovery is unavailable. */
  readonly componentDeclarations?: readonly ComponentDeclaration[]

  /** Undefined when authored component reference discovery is unavailable. */
  readonly componentReferences?: readonly ComponentReference[]

  /** Undefined when inline style discovery is unavailable. */
  readonly inlineStyles?: readonly InlineStyleFinding[]

  /** Undefined when external stylesheet discovery is unavailable. */
  readonly externalStyleReferences?: readonly ExternalStyleReference[]

  /** Undefined when external template discovery is unavailable. */
  readonly externalTemplateReferences?: readonly ExternalTemplateReference[]

  /**
   * Root elements of the normalized markup structure.
   *
   * Undefined indicates unavailable element structure.
   * An empty array indicates that no elements were discovered.
   */
  readonly elements?: readonly MarkupElement[]
}

/**
 * Represents normalized findings from an external framework template.
 *
 * Findings retain their authored source locations and component association.
 */
export interface ExternalTemplateAnalysisResult extends AdapterAnalysisResult {
  readonly classReferences: readonly ClassReference[]

  /** Undefined when authored component reference discovery is unavailable. */
  readonly componentReferences?: readonly ComponentReference[]

  readonly elements?: readonly MarkupElement[]
}

/**
 * Optional capability for interpreting external templates using
 * the owning framework's semantics.
 */
export interface ExternalTemplateAnalyzer {
  readonly supportedLanguageIds: readonly LanguageId[]

  readonly analyze: (
    document: SourceDocument,
    reference: ExternalTemplateReference,
  ) => ExternalTemplateAnalysisResult | Promise<ExternalTemplateAnalysisResult>
}

/**
 * An adapter responsible for analyzing framework components
 * or markup documents.
 */
export interface FrameworkAdapter extends AdapterMetadata {
  readonly kind: 'framework'

  readonly externalTemplates?: ExternalTemplateAnalyzer

  /**
   * Interprets normalized stylesheet boundaries using framework semantics.
   *
   * Receives rules with authored source locations and their surrounding
   * styling scopes. Undefined indicates unavailable boundary interpretation.
   */
  readonly analyzeStyleBoundaries?: (
    rules: readonly StyleRule[],
    scopes: readonly StyleScope[],
  ) => StyleBoundaryFindings

  readonly analyze: (
    document: SourceDocument,
  ) => FrameworkAnalysisResult | Promise<FrameworkAnalysisResult>
}
