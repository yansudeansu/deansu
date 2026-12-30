import type {
  EmbeddedStyleBlock,
  MarkupElement,
  ResourceResolutionLimitation,
} from '@deansu/contracts'

import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'
import { extractStylesheetApplicability } from './stylesheet-applicability.js'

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
  documentResolutionLimitation?: ResourceResolutionLimitation,
): readonly EmbeddedStyleBlock[] {
  const styleBlocks: EmbeddedStyleBlock[] = []

  visitElements(elements, (element, templates) => {
    if (!isCssStyleElement(element) || !element.startTagLocation || !element.endTagLocation) {
      return
    }

    styleBlocks.push({
      applicability: extractStylesheetApplicability(element, templates),
      ...(documentResolutionLimitation
        ? { resolutionLimitation: documentResolutionLimitation }
        : {}),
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
