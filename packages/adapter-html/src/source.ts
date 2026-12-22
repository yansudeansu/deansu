import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'

interface HtmlSourceRange {
  readonly startOffset: number
  readonly endOffset: number
}

export type HtmlSourceReader = ReturnType<typeof createHtmlSourceReader>

export function createHtmlSourceReader(document: SourceDocument) {
  const resolveLocation = createSourceLocationResolver(document)

  return {
    resolveLocation,
    read({ startOffset, endOffset }: HtmlSourceRange) {
      return {
        text: document.content.slice(startOffset, endOffset),
        location: resolveLocation(startOffset, endOffset),
      }
    },
  }
}
