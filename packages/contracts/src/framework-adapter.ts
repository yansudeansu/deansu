import type { AdapterAnalysisResult, AdapterMetadata } from './adapter.js'
import type { StyleScope } from './context.js'
import type { LanguageId } from './language.js'
import type { ClassReference } from './reference.js'
import type { SourceDocument, SourceLocation } from './source.js'
import type { MarkupElement } from './markup.js'

/**
 * Represents a stylesheet embedded within a source document.
 */
export interface EmbeddedStyleBlock {
  readonly languageId: LanguageId

  /**
   * Identifies the stylesheet content within the original document,
   * excluding surrounding markup or delimiters.
   */
  readonly location: SourceLocation

  /**
   * Additional styling scopes established by the surrounding component.
   */
  readonly scopes: readonly StyleScope[]
}

/**
 * Represents normalized findings produced by a framework adapter.
 */
export interface FrameworkAnalysisResult extends AdapterAnalysisResult {
  readonly classReferences: readonly ClassReference[]
  readonly styleBlocks: readonly EmbeddedStyleBlock[]

  /**
   * Root elements of the normalized markup structure.
   *
   * Undefined indicates unavailable element structure.
   * An empty array indicates that no elements were discovered.
   */
  readonly elements?: readonly MarkupElement[]
}

/**
 * An adapter responsible for analyzing framework components
 * or markup documents.
 */
export interface FrameworkAdapter extends AdapterMetadata {
  readonly kind: 'framework'

  readonly analyze: (
    document: SourceDocument,
  ) => FrameworkAnalysisResult | Promise<FrameworkAnalysisResult>
}
