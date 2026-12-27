import type { EmbeddedStyleBlock, SourceDocument, StylingAnalysisResult } from '@deansu/contracts'
import { snapshotStylingResult } from './analysis-snapshot.js'
import {
  createEmbeddedSourceLocationMapper,
  createMappedSourceLocationMapper,
} from './source-mapping.js'
import { projectStylingScopes } from './style-scope-projection.js'

/**
 * Projects normalized embedded styling findings into their original
 * source document without changing authored styling semantics.
 */
export function projectEmbeddedStylingResult(
  document: SourceDocument,
  fragment: SourceDocument,
  block: EmbeddedStyleBlock,
  result: StylingAnalysisResult,
): StylingAnalysisResult {
  if (result.documentUri !== fragment.uri) {
    throw new Error('Styling result belongs to a different source fragment')
  }

  if (fragment.languageId !== block.languageId) {
    throw new Error('Embedded source language does not match the style block')
  }

  const map = block.mappedContent
    ? createMappedSourceLocationMapper(document, fragment, block.location, block.mappedContent)
    : createEmbeddedSourceLocationMapper(document, fragment, block.location)

  const projected = snapshotStylingResult(result, (location) =>
    location.uri === fragment.uri ? map(location) : location,
  )

  return projectStylingScopes(
    {
      ...projected,
      documentUri: document.uri,
    },
    block.scopes,
  )
}
