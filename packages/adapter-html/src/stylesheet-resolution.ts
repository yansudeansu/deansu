import type { MarkupElement, ResourceResolutionLimitation, SourceLocation } from '@deansu/contracts'
import { findAttribute } from './attribute.js'
import { visitElements } from './element.js'

export function extractDocumentBaseResolutionLimitation(
  elements: readonly MarkupElement[],
): ResourceResolutionLimitation | undefined {
  let firstBase: ResourceResolutionLimitation | undefined

  visitElements(elements, (element, templates) => {
    if (
      element.tagName !== 'base' ||
      element.namespace !== 'http://www.w3.org/1999/xhtml' ||
      element.origin !== 'authored' ||
      templates.length > 0
    ) {
      return
    }

    const href = findAttribute(element, 'href')

    if (!href) {
      return
    }

    const location = href.location ?? element.location

    if (!firstBase || location.range.start.offset < firstBase.location.range.start.offset) {
      firstBase = {
        reason: 'Resource resolution with an authored HTML base URL is unsupported.',
        location,
      }
    }
  })

  return firstBase
}

function containsUnsupportedUrlCharacters(value: string): boolean {
  for (const character of value) {
    const code = character.charCodeAt(0)

    if (code <= 0x1f || code === 0x7f || code === 0x5c) {
      return true
    }
  }

  return false
}

export function extractStylesheetResolutionLimitation(
  element: Extract<MarkupElement, { origin: 'authored' }>,
  specifier: string,
  specifierLocation: SourceLocation,
): ResourceResolutionLimitation | undefined {
  const normalized = specifier.trim()

  if (normalized === '') {
    return {
      reason: 'The stylesheet URL is empty.',
      location: specifierLocation,
    }
  }

  if (
    normalized.startsWith('/') ||
    /^[a-z][a-z0-9+.-]*:/i.test(normalized) ||
    containsUnsupportedUrlCharacters(specifier)
  ) {
    return {
      reason: 'The stylesheet URL is not a supported relative resource reference.',
      location: specifierLocation,
    }
  }

  const type = findAttribute(element, 'type')

  if (type && type.value !== '' && type.value.toLowerCase() !== 'text/css') {
    return {
      reason: 'The authored stylesheet type is unsupported.',
      location: type.location ?? element.startTagLocation ?? element.location,
    }
  }

  return undefined
}
