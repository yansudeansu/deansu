import { createStaticAttributeEvidence } from '@deansu/adapter-utils'
import { createClassEvidence } from '@deansu/adapter-utils'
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
  inert: boolean,
  hasElementParent: boolean,
): MarkupElement {
  const attributes = normalizeAttributes(element, source)
  const classValues = attributes
    .filter(
      (attribute) =>
        attribute.name === 'class' &&
        attribute.namespace === undefined &&
        attribute.prefix === undefined,
    )
    .map((attribute) => attribute.value)

  const base = {
    identity: 'native' as const,
    structure: 'document' as const,
    structuralEvidence: {
      presence: inert ? ('inert' as const) : ('established' as const),
      multiplicity: 'single' as const,
      parent: !inert && hasElementParent ? ('established' as const) : ('unknown' as const),
      children: inert ? ('unknown' as const) : ('established' as const),
    },
    tagName: element.tagName,
    namespace: element.namespaceURI,
    attributes,
    attributeEvidence: createStaticAttributeEvidence(attributes, true),
    classEvidence: createClassEvidence(classValues, [], true),
    children: normalizeElements(element, source, inert, true),
    ...(isTemplate(element)
      ? {
          templateContent: normalizeElements(element.content, source, true, false),
        }
      : {}),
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
  inert = false,
  hasElementParent = false,
): readonly MarkupElement[] {
  return parent.childNodes
    .filter(defaultTreeAdapter.isElementNode)
    .map((element) => normalizeElement(element, source, inert, hasElementParent))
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
