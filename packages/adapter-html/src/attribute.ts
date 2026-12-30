import type { MarkupAttribute, MarkupElement } from '@deansu/contracts'
import type { DefaultTreeAdapterTypes } from 'parse5'

import type { HtmlSourceReader } from './source.js'

function asciiLowerCase(value: string): string {
  return value.replace(/[A-Z]/g, (character) => character.toLowerCase())
}

function normalizeAttributeLocations(
  text: string,
  startOffset: number,
  qualifiedName: string,
  source: HtmlSourceReader,
): Pick<MarkupAttribute, 'nameLocation' | 'valueLocation'> {
  const name = text.match(/^(?:=|[^\t\n\f\r =/>])[^\t\n\f\r =/>]*/)?.[0]

  if (!name || asciiLowerCase(name.replaceAll('\0', '\uFFFD')) !== asciiLowerCase(qualifiedName)) {
    return {}
  }

  const nameEnd = startOffset + name.length
  const nameLocation = source.resolveLocation(startOffset, nameEnd)
  const assignment = text.slice(name.length).match(/^[\t\n\f\r ]*=[\t\n\f\r ]*/)

  if (!assignment) {
    return { nameLocation }
  }

  const rawValueStart = name.length + assignment[0].length
  const quote = text[rawValueStart]
  const quoted = quote === '"' || quote === "'"

  const valueStart = rawValueStart + (quoted ? 1 : 0)
  const valueEnd =
    quoted && text.length > valueStart && text.endsWith(quote) ? text.length - 1 : text.length

  return {
    nameLocation,
    valueLocation: source.resolveLocation(startOffset + valueStart, startOffset + valueEnd),
  }
}

export function normalizeAttributes(
  element: DefaultTreeAdapterTypes.Element,
  source: HtmlSourceReader,
): readonly MarkupAttribute[] {
  return element.attrs.map((attribute) => {
    const qualifiedName = attribute.prefix
      ? `${attribute.prefix}:${attribute.name}`
      : attribute.name

    const locations = element.sourceCodeLocation?.attrs
    const locationKey = asciiLowerCase(qualifiedName)
    const attributeLocation =
      locations && Object.hasOwn(locations, locationKey) ? locations[locationKey] : undefined

    const normalized: MarkupAttribute = {
      name: attribute.name,
      value: attribute.value,
      ...(attribute.namespace ? { namespace: attribute.namespace } : {}),
      ...(attribute.prefix ? { prefix: attribute.prefix } : {}),
    }

    if (!attributeLocation) {
      return normalized
    }

    const { text, location } = source.read(attributeLocation)

    return {
      ...normalized,
      location,
      ...normalizeAttributeLocations(text, attributeLocation.startOffset, qualifiedName, source),
    }
  })
}

export function findAttribute(element: MarkupElement, name: string) {
  return element.attributes.find(
    (attribute) =>
      attribute.name === name &&
      attribute.namespace === undefined &&
      attribute.prefix === undefined,
  )
}
