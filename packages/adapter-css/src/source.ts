import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import type { CssNode } from 'css-tree'

export interface CssSourceReader {
  readonly read: (node: CssNode) => {
    readonly text: string
    readonly location: SourceLocation
  }
  readonly resolveLocation: (startOffset: number, endOffset: number) => SourceLocation
}

export function createCssSourceReader(document: SourceDocument): CssSourceReader {
  const resolveLocation = createSourceLocationResolver(document)

  return {
    resolveLocation,
    read(node) {
      if (!node.loc) {
        throw new Error(`Missing source location for CSS node: ${node.type}`)
      }

      const { start, end } = node.loc

      return {
        text: document.content.slice(start.offset, end.offset),
        location: resolveLocation(start.offset, end.offset),
      }
    },
  }
}
