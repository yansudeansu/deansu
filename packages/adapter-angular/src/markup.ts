import { createTemplateAttributeEvidence } from '@deansu/adapter-utils'
import type { Element, Node } from '@angular/compiler'
import type {
  ComponentReference,
  InlineStyleFinding,
  MarkupElement,
  SourceLocation,
} from '@deansu/contracts'
import { resolveAttribute, type AngularAttributeResolution } from './attribute-resolution.js'
import { collectAuthoredElements } from './authored-traversal.js'
import type { AngularBindingIndex } from './binding-index.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { discoverComponentReference } from './component-reference.js'
import { normalizeElement } from './element.js'
import { extractElementInlineStyles } from './element-inline-style.js'
import { resolveElementClassBindingScope } from './element-class-binding-scope.js'
import { createElementLocationResolver } from './element-location.js'
import { collectNonBindableElements } from './non-bindable.js'
import { resolveStaticClassPrefix } from './static-class-prefix.js'
import { resolveStructuralEvidence, resolveStructuralIdentity } from './structural-evidence.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularElementEvidence {
  readonly element: Element
  readonly resolutions: readonly AngularAttributeResolution[]
  readonly classBindingScope: ClassBindingScope
  readonly staticClassPrefix: string | null | undefined
}

interface AngularMarkupResult {
  readonly elements: readonly MarkupElement[]
  readonly evidence: readonly AngularElementEvidence[]
  readonly componentReferences: readonly ComponentReference[]
  readonly inlineStyles: readonly InlineStyleFinding[]
}

export function discoverMarkup(
  nodes: readonly Node[],
  source: AngularTemplateSource,
  bindingIndex: AngularBindingIndex,
  component?: SourceLocation,
  classBindingScope: ClassBindingScope = 'unknown',
): AngularMarkupResult {
  const authored = collectAuthoredElements(nodes)
  const nonBindable = collectNonBindableElements(authored)
  const resolveLocations = createElementLocationResolver(source)

  const evidence = authored.map(({ element }) => ({
    element,
    resolutions: element.attrs.map((attribute) =>
      resolveAttribute(attribute, bindingIndex, nonBindable.has(element)),
    ),
    classBindingScope: resolveElementClassBindingScope(
      element,
      bindingIndex,
      classBindingScope,
      nonBindable.has(element),
    ),
    staticClassPrefix: nonBindable.has(element)
      ? undefined
      : resolveStaticClassPrefix(element, bindingIndex),
  }))

  const inlineStyles = evidence.flatMap(({ element, resolutions }) =>
    extractElementInlineStyles(
      resolutions,
      source,
      resolveLocations(element).location,
      resolveStructuralIdentity(element, classBindingScope),
      component,
    ),
  )

  const evidenceByElement = new Map(evidence.map((entry) => [entry.element, entry]))

  const elements: MarkupElement[] = []
  const componentReferences: ComponentReference[] = []
  const childrenByParent = new Map<Element, MarkupElement[]>()

  for (const entry of [...authored].reverse()) {
    const { element, parent } = entry
    const children = childrenByParent.get(element) ?? []
    const elementEvidence = evidenceByElement.get(element)
    const resolutions = elementEvidence?.resolutions ?? []
    const elementClassBindingScope = elementEvidence?.classBindingScope ?? 'unknown'

    const locations = resolveLocations(element)

    if (!nonBindable.has(element)) {
      const reference = discoverComponentReference(element, locations.location, source, component)

      if (reference !== undefined) {
        componentReferences.push(reference)
      }
    }

    const staticClassPrefix = elementEvidence?.staticClassPrefix

    const normalizedElement = normalizeElement(
      element,
      source,
      locations,
      resolutions,
      children.reverse(),
      component,
      elementClassBindingScope,
      staticClassPrefix,
    )

    const identifiedElement: MarkupElement = {
      ...normalizedElement,
      identity: resolveStructuralIdentity(element, classBindingScope),
    }

    const normalized: MarkupElement = {
      ...identifiedElement,
      attributeEvidence: createTemplateAttributeEvidence(
        identifiedElement.attributes,
        identifiedElement.dynamicAttributes ?? [],
        identifiedElement.identity === 'native' &&
          identifiedElement.namespace === 'http://www.w3.org/1999/xhtml' &&
          resolutions.every(
            (resolution) =>
              resolution.status !== 'excluded' || resolution.reason !== 'internationalization',
          ),
      ),
      structuralEvidence: resolveStructuralEvidence(entry, identifiedElement, classBindingScope),
    }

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
    inlineStyles,
  }
}
