import { Block, Element, Expansion, ExpansionCase, type Node } from '@angular/compiler'
import type { SourceLocation } from '@deansu/contracts'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularElementLocations {
  readonly location: SourceLocation
  readonly startTagLocation: SourceLocation
  readonly endTagLocation?: SourceLocation
}

function getNodeEnd(node: Node, cache: WeakMap<Node, number>): number {
  const cached = cache.get(node)

  if (cached !== undefined) {
    return cached
  }

  let end = node.sourceSpan.end.offset

  if (node instanceof Element || node instanceof Block) {
    if (node.endSourceSpan === null) {
      for (const child of node.children) {
        end = Math.max(end, getNodeEnd(child, cache))
      }
    }
  } else if (node instanceof Expansion) {
    for (const expansionCase of node.cases) {
      end = Math.max(end, getNodeEnd(expansionCase, cache))
    }
  } else if (node instanceof ExpansionCase) {
    for (const child of node.expression) {
      end = Math.max(end, getNodeEnd(child, cache))
    }
  }

  cache.set(node, end)

  return end
}

export function createElementLocationResolver(
  source: AngularTemplateSource,
): (element: Element) => AngularElementLocations {
  const cache = new WeakMap<Node, number>()

  return (element) => {
    const startTagLocation = source.location(
      element.startSourceSpan.start.offset,
      element.startSourceSpan.end.offset,
    )

    const endTagLocation =
      element.isSelfClosing || element.isVoid || element.endSourceSpan === null
        ? undefined
        : source.location(element.endSourceSpan.start.offset, element.endSourceSpan.end.offset)

    return {
      location: source.location(element.sourceSpan.start.offset, getNodeEnd(element, cache)),
      startTagLocation,
      ...(endTagLocation !== undefined ? { endTagLocation } : {}),
    }
  }
}
