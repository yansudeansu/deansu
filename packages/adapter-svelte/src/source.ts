import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'

export function createSvelteSource(document: SourceDocument) {
  const resolveLocation = createSourceLocationResolver(document)
  const offset = document.content.startsWith('\uFEFF') ? 1 : 0
  const content = document.content.slice(offset)

  return {
    content,
    component: resolveLocation(0, document.content.length),
    location(start: number, end: number) {
      return resolveLocation(start + offset, end + offset)
    },
    read(start: number, end: number): string {
      return content.slice(start, end)
    },
  }
}

export type SvelteSource = ReturnType<typeof createSvelteSource>
