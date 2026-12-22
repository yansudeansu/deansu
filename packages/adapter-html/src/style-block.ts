import type { EmbeddedStyleBlock, MarkupElement } from '@deansu/contracts'

import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'

function isCssStyleElement(element: MarkupElement): boolean {
  if (element.tagName !== 'style' || element.namespace !== 'http://www.w3.org/1999/xhtml') {
    return false
  }

  const type = element.attributes.find(
    (attribute) =>
      attribute.name === 'type' &&
      attribute.namespace === undefined &&
      attribute.prefix === undefined,
  )?.value

  return type === undefined || type === '' || type.toLowerCase() === 'text/css'
}

export function extractStyleBlocks(
  elements: readonly MarkupElement[],
  source: HtmlSourceReader,
): readonly EmbeddedStyleBlock[] {
  const styleBlocks: EmbeddedStyleBlock[] = []

  visitElements(elements, (element) => {
    if (!isCssStyleElement(element) || !element.startTagLocation || !element.endTagLocation) {
      return
    }

    styleBlocks.push({
      languageId: 'css',
      location: source.resolveLocation(
        element.startTagLocation.range.end.offset,
        element.endTagLocation.range.start.offset,
      ),
      scopes: [],
    })
  })

  return styleBlocks.sort(
    (left, right) => left.location.range.start.offset - right.location.range.start.offset,
  )
}
