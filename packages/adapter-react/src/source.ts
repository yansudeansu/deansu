import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'

export function createReactSource(document: SourceDocument) {
  const location = createSourceLocationResolver(document)

  return {
    location,
    read(start: number, end: number): string {
      return document.content.slice(start, end)
    },
  }
}

export type ReactSource = ReturnType<typeof createReactSource>
