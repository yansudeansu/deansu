import { createTemplateAttributeEvidence } from '@deansu/adapter-utils'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { InlineStyleFinding, MarkupElement, MarkupStructuralEvidence } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { normalizeAttributes } from './attribute.js'
import { normalizeDynamicAttributes } from './dynamic-attribute.js'
import { analyzeElementClassEvidence } from './element-class-evidence.js'
import { extractElementInlineStyles } from './element-inline-style.js'
import {
  resolveChildNamespace,
  resolveClassAttributeContext,
  resolveElementNamespace,
} from './element-context.js'
import type { ElementNamespace } from './element-context.js'
import { isEstablishedNativeElement } from './native-element.js'
import type { SvelteSource } from './source.js'
import { collectTemplateElementEvidence } from './template.js'
import type { SvelteTemplateElement } from './template.js'

const namespaces: Readonly<Partial<Record<ElementNamespace, string>>> = {
  html: 'http://www.w3.org/1999/xhtml',
  svg: 'http://www.w3.org/2000/svg',
  mathml: 'http://www.w3.org/1998/Math/MathML',
}

function resolveElementIdentity(
  element: SvelteTemplateElement,
): NonNullable<MarkupElement['identity']> {
  if (isEstablishedNativeElement(element)) {
    return 'native'
  }

  if (element.type === 'Component' || element.type === 'SvelteComponent') {
    return 'component'
  }

  return 'unknown'
}

export function normalizeElement(
  element: SvelteTemplateElement,
  source: SvelteSource,
  parentNamespace: ElementNamespace,
  mayHaveScopeHash: boolean,
  conditional = false,
  repeated = false,
  unknown = false,
  establishedParent = false,
  inlineStyles?: InlineStyleFinding[],
): MarkupElement {
  const namespace = resolveElementNamespace(element, parentNamespace)
  const dynamicAttributes = normalizeDynamicAttributes(element, source)
  const attributes = normalizeAttributes(element, source)
  const namespaceUri = namespaces[namespace]
  const identity = resolveElementIdentity(element)
  const unresolved = unknown || identity !== 'native'

  const establishedChildren =
    !unresolved &&
    element.fragment.nodes.every(
      (child) =>
        child.type === 'Text' ||
        child.type === 'Comment' ||
        (child.type === 'RegularElement' && isEstablishedNativeElement(child)),
    )

  inlineStyles?.push(
    ...extractElementInlineStyles(
      element,
      attributes,
      source,
      identity === 'native' && namespaceUri !== undefined && !unresolved,
    ),
  )

  const structuralEvidence: MarkupStructuralEvidence = {
    presence: unresolved ? 'unknown' : conditional ? 'conditional' : 'established',
    multiplicity: unresolved ? 'unknown' : repeated ? 'repeated' : 'single',
    parent: establishedParent && !unresolved ? 'established' : 'unknown',
    children: establishedChildren ? 'established' : 'unknown',
  }

  return {
    origin: 'authored',
    structure: 'template',
    identity,
    structuralEvidence,
    tagName: element.name,
    ...(namespaceUri !== undefined ? { namespace: namespaceUri } : {}),
    attributes,
    attributeEvidence: createTemplateAttributeEvidence(
      attributes,
      dynamicAttributes,
      identity === 'native' &&
        namespaceUri === 'http://www.w3.org/1999/xhtml' &&
        !unresolved &&
        element.attributes.every(
          (attribute) => attribute.type === 'Attribute' || attribute.type === 'ClassDirective',
        ),
    ),
    classEvidence: isEstablishedNativeElement(element)
      ? analyzeElementClassEvidence(
          element,
          source,
          mayHaveScopeHash,
          resolveClassAttributeContext(namespace),
        )
      : createClassEvidence([], [], false),
    ...(dynamicAttributes.length > 0 ? { dynamicAttributes } : {}),
    component: source.component,
    children: normalizeElements(
      element.fragment,
      source,
      resolveChildNamespace(element, namespace),
      mayHaveScopeHash,
      conditional,
      repeated,
      unresolved,
      !unresolved,
      inlineStyles,
    ),
    location: source.location(element.start, element.end),
  }
}

export function normalizeElements(
  fragment: AST.Fragment,
  source: SvelteSource,
  parentNamespace: ElementNamespace = 'html',
  mayHaveScopeHash = false,
  conditional = false,
  repeated = false,
  unknown = false,
  establishedParent = false,
  inlineStyles?: InlineStyleFinding[],
): readonly MarkupElement[] {
  return collectTemplateElementEvidence(fragment).map((entry) =>
    normalizeElement(
      entry.element,
      source,
      parentNamespace,
      mayHaveScopeHash,
      conditional || entry.conditional,
      repeated || entry.repeated,
      unknown || entry.unknown,
      establishedParent && fragment.nodes.some((node) => node === entry.element),
      inlineStyles,
    ),
  )
}
