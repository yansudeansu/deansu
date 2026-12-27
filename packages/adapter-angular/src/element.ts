import type { Element } from '@angular/compiler'
import type { MarkupElement, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { normalizeAttributes } from './attribute.js'
import type { AngularElementLocations } from './element-location.js'
import { normalizeElementName } from './name.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'

export function normalizeElement(
  element: Element,
  source: AngularTemplateSource,
  locations: AngularElementLocations,
  resolutions: readonly AngularAttributeResolution[],
  children: readonly MarkupElement[],
  component?: SourceLocation,
): MarkupElement {
  const name = normalizeElementName(element.name)
  const { attributes, dynamicAttributes } = normalizeAttributes(resolutions, source)

  const isTemplate =
    name.namespace === htmlNamespace &&
    (name.tagName === 'template' || name.tagName === 'ng-template')

  return {
    origin: 'authored',
    structure: 'template',
    ...name,
    ...locations,
    attributes,
    dynamicAttributes,
    children: isTemplate ? [] : children,
    ...(isTemplate ? { templateContent: children } : {}),
    ...(component !== undefined ? { component } : {}),
  }
}
