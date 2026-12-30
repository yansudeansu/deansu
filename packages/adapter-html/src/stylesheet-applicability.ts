import type {
  MarkupElement,
  StyleCondition,
  StylesheetApplicability,
  StylesheetLimitation,
} from '@deansu/contracts'
import { findAttribute } from './attribute.js'

function classifyMediaType(value: string): StyleCondition['mediaType'] {
  const normalized = value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '').toLowerCase()

  if (/^(?:only[\t\n\f\r ]+)?screen$/.test(normalized)) {
    return 'screen'
  }

  if (/^(?:only[\t\n\f\r ]+)?print$/.test(normalized)) {
    return 'print'
  }

  return undefined
}

function collectTemplateLimitations(templates: readonly MarkupElement[]): StylesheetLimitation[] {
  const limitations: StylesheetLimitation[] = []

  for (const template of templates) {
    const shadowRootMode = findAttribute(template, 'shadowrootmode')
    const mode = shadowRootMode?.value.toLowerCase()

    const location = template.startTagLocation ?? template.location

    if (mode === 'open' || mode === 'closed') {
      const shadowLocation = shadowRootMode?.location ?? location

      if (shadowLocation) {
        limitations.push({
          kind: 'unsupported',
          reason: 'Stylesheet applicability within declarative shadow DOM is not established.',
          location: shadowLocation,
        })
      }

      continue
    }

    if (location) {
      limitations.push({
        kind: 'inert',
        reason: 'The stylesheet is authored within inert HTML template content.',
        location,
      })
    }
  }

  return limitations
}

export function extractStylesheetApplicability(
  element: MarkupElement,
  templates: readonly MarkupElement[],
): StylesheetApplicability {
  const conditions: StyleCondition[] = []
  const limitations = collectTemplateLimitations(templates)

  const media = findAttribute(element, 'media')

  if (media?.valueLocation && /[^\t\n\f\r ]/.test(media.value)) {
    const mediaType = classifyMediaType(media.value)

    conditions.push({
      kind: 'media',
      text: media.value,
      location: media.valueLocation,
      ...(mediaType !== undefined ? { mediaType } : {}),
    })
  }

  if (element.tagName === 'link') {
    const disabled = findAttribute(element, 'disabled')

    if (disabled?.location) {
      limitations.push({
        kind: 'disabled',
        reason: 'The stylesheet link has an authored disabled attribute.',
        location: disabled.location,
      })
    }

    const rel = findAttribute(element, 'rel')

    if (
      rel?.location &&
      rel.value
        .toLowerCase()
        .split(/[\t\n\f\r ]+/)
        .includes('alternate')
    ) {
      limitations.push({
        kind: 'alternate',
        reason: 'The stylesheet link declares an alternate stylesheet.',
        location: rel.location,
      })
    }
  }

  return {
    conditions,
    limitations,
  }
}
