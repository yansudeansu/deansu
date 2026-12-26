import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'

export function createVueSource(document: SourceDocument) {
  const location = createSourceLocationResolver(document)

  return {
    location,
    read(start: number, end: number): string {
      return document.content.slice(start, end)
    },
  }
}

export type VueSource = ReturnType<typeof createVueSource>
