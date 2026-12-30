import type { MarkupElement } from '@deansu/contracts'
import { defaultTreeAdapter, type DefaultTreeAdapterTypes } from 'parse5'

import { normalizeAttributes } from './attribute.js'
import type { HtmlSourceReader } from './source.js'

function isTemplate(
  element: DefaultTreeAdapterTypes.Element,
): element is DefaultTreeAdapterTypes.Template {
  return element.tagName === 'template' && 'content' in element
}

function normalizeElement(
  element: DefaultTreeAdapterTypes.Element,
  source: HtmlSourceReader,
): MarkupElement {
  const base = {
    tagName: element.tagName,
    namespace: element.namespaceURI,
    attributes: normalizeAttributes(element, source),
    children: normalizeElements(element, source),
    ...(isTemplate(element) ? { templateContent: normalizeElements(element.content, source) } : {}),
  }

  const location = element.sourceCodeLocation

  if (!location) {
    return {
      ...base,
      origin: 'implicit',
    }
  }

  return {
    ...base,
    origin: 'authored',
    location: source.resolveLocation(location.startOffset, location.endOffset),
    ...(location.startTag
      ? {
          startTagLocation: source.resolveLocation(
            location.startTag.startOffset,
            location.startTag.endOffset,
          ),
        }
      : {}),
    ...(location.endTag
      ? {
          endTagLocation: source.resolveLocation(
            location.endTag.startOffset,
            location.endTag.endOffset,
          ),
        }
      : {}),
  }
}

export function normalizeElements(
  parent: DefaultTreeAdapterTypes.ParentNode,
  source: HtmlSourceReader,
): readonly MarkupElement[] {
  return parent.childNodes
    .filter(defaultTreeAdapter.isElementNode)
    .map((element) => normalizeElement(element, source))
}

export function visitElements(
  elements: readonly MarkupElement[],
  visit: (element: MarkupElement, templates: readonly MarkupElement[]) => void,
  templates: readonly MarkupElement[] = [],
): void {
  for (const element of elements) {
    visit(element, templates)
    visitElements(element.children, visit, templates)

    if (element.templateContent) {
      visitElements(element.templateContent, visit, [...templates, element])
    }
  }
}
