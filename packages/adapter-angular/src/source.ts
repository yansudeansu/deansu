import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'

export function createAngularSource(document: SourceDocument) {
  const location = createSourceLocationResolver(document)

  return {
    location,
    read(start: number, end: number): string {
      return document.content.slice(start, end)
    },
  }
}

export type AngularSource = ReturnType<typeof createAngularSource>
