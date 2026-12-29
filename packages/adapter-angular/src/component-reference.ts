import type { Element } from '@angular/compiler'
import type { ComponentReference, SourceLocation } from '@deansu/contracts'
import { normalizeElementName } from './name.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'

const builtInElements = new Set(['ng-container', 'ng-template', 'ng-content'])

export function discoverComponentReference(
  element: Element,
  location: SourceLocation,
  source: AngularTemplateSource,
  component?: SourceLocation,
): ComponentReference | undefined {
  const { tagName, namespace } = normalizeElementName(element.name)

  if (
    namespace !== htmlNamespace ||
    !tagName.includes('-') ||
    builtInElements.has(tagName.toLowerCase())
  ) {
    return undefined
  }

  const start = element.startSourceSpan.start.offset + 1
  const end = start + tagName.length

  if (source.read(start, end) !== tagName) {
    return undefined
  }

  const nameLocation = source.location(start, end)

  return {
    name: tagName,
    location,
    nameLocation,
    ...(component !== undefined ? { component } : {}),
    evidence: {
      kind: 'source',
      reason: 'Authored Angular reference using a potential component tag',
      locations: [nameLocation],
    },
  }
}
