import type { Element, Node } from '@angular/compiler'
import type { ComponentReference, MarkupElement, SourceLocation } from '@deansu/contracts'
import { resolveAttribute, type AngularAttributeResolution } from './attribute-resolution.js'
import { collectAuthoredElements } from './authored-traversal.js'
import type { AngularBindingIndex } from './binding-index.js'
import { discoverComponentReference } from './component-reference.js'
import { normalizeElement } from './element.js'
import { createElementLocationResolver } from './element-location.js'
import { collectNonBindableElements } from './non-bindable.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularElementEvidence {
  readonly element: Element
  readonly resolutions: readonly AngularAttributeResolution[]
}

interface AngularMarkupResult {
  readonly elements: readonly MarkupElement[]
  readonly evidence: readonly AngularElementEvidence[]
  readonly componentReferences: readonly ComponentReference[]
}

export function discoverMarkup(
  nodes: readonly Node[],
  source: AngularTemplateSource,
  bindingIndex: AngularBindingIndex,
  component?: SourceLocation,
): AngularMarkupResult {
  const authored = collectAuthoredElements(nodes)
  const nonBindable = collectNonBindableElements(authored)
  const resolveLocations = createElementLocationResolver(source)

  const evidence = authored.map(({ element }) => ({
    element,
    resolutions: element.attrs.map((attribute) =>
      resolveAttribute(attribute, bindingIndex, nonBindable.has(element)),
    ),
  }))

  const resolutionsByElement = new Map(
    evidence.map(({ element, resolutions }) => [element, resolutions]),
  )

  const elements: MarkupElement[] = []
  const componentReferences: ComponentReference[] = []
  const childrenByParent = new Map<Element, MarkupElement[]>()

  for (const { element, parent } of [...authored].reverse()) {
    const children = childrenByParent.get(element) ?? []
    const resolutions = resolutionsByElement.get(element) ?? []

    const locations = resolveLocations(element)

    if (!nonBindable.has(element)) {
      const reference = discoverComponentReference(element, locations.location, source, component)

      if (reference !== undefined) {
        componentReferences.push(reference)
      }
    }

    const normalized = normalizeElement(
      element,
      source,
      locations,
      resolutions,
      children.reverse(),
      component,
    )

    childrenByParent.delete(element)

    if (parent === undefined) {
      elements.push(normalized)
      continue
    }

    const siblings = childrenByParent.get(parent)

    if (siblings === undefined) {
      childrenByParent.set(parent, [normalized])
    } else {
      siblings.push(normalized)
    }
  }

  return {
    elements: elements.reverse(),
    evidence,
    componentReferences: componentReferences.reverse(),
  }
}
