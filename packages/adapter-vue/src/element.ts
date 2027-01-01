import { createTemplateAttributeEvidence } from '@deansu/adapter-utils'
import { createClassEvidence } from '@deansu/adapter-utils'
import type {
  InlineStyleFinding,
  MarkupElement,
  MarkupStructuralEvidence,
  SourceLocation,
} from '@deansu/contracts'
import { ElementTypes, Namespaces, NodeTypes } from '@vue/compiler-dom'
import type { ElementNode, TemplateChildNode } from '@vue/compiler-dom'
import { normalizeAttributes } from './attribute.js'
import { invalidateClassContribution } from './class-contribution.js'
import { normalizeDynamicAttributes } from './dynamic-attribute.js'
import { analyzeElementClassEvidence } from './element-class-evidence.js'
import { extractElementInlineStyles } from './element-inline-style.js'
import type { VueSource } from './source.js'

const namespaces: Readonly<Partial<Record<number, string>>> = {
  [Namespaces.HTML]: 'http://www.w3.org/1999/xhtml',
  [Namespaces.SVG]: 'http://www.w3.org/2000/svg',
  [Namespaces.MATH_ML]: 'http://www.w3.org/1998/Math/MathML',
}

const supportedDirectives = new Set([
  'bind',
  'on',
  'if',
  'else-if',
  'else',
  'for',
  'show',
  'model',
  'html',
  'text',
  'once',
  'memo',
  'cloak',
  'pre',
])

function resolveElementClassEvidence(element: ElementNode, source: VueSource) {
  if (element.tagType !== ElementTypes.ELEMENT || namespaces[element.ns] === undefined) {
    return createClassEvidence([], [], false)
  }

  const evidence = analyzeElementClassEvidence(element, source)
  const hasUnsupportedDirective = element.props.some(
    (property) => property.type === NodeTypes.DIRECTIVE && !supportedDirectives.has(property.name),
  )

  return hasUnsupportedDirective ? invalidateClassContribution(evidence) : evidence
}

function resolveElementIdentity(element: ElementNode): NonNullable<MarkupElement['identity']> {
  switch (element.tagType) {
    case ElementTypes.ELEMENT:
      return 'native'
    case ElementTypes.COMPONENT:
      return 'component'
    case ElementTypes.SLOT:
    case ElementTypes.TEMPLATE:
      return 'special'
    default:
      return 'unknown'
  }
}

export function normalizeElement(
  element: ElementNode,
  source: VueSource,
  component?: SourceLocation,
  inheritedConditional = false,
  inheritedRepeated = false,
  inheritedUnknown = false,
  establishedParent = false,
  inlineStyles?: InlineStyleFinding[],
): MarkupElement {
  const namespace = namespaces[element.ns]
  const dynamicAttributes = normalizeDynamicAttributes(element, source)
  const attributes = normalizeAttributes(element, source)
  const identity = resolveElementIdentity(element)

  const directives = element.props.filter((property) => property.type === NodeTypes.DIRECTIVE)

  const repeated = inheritedRepeated || directives.some((directive) => directive.name === 'for')

  const conditional =
    inheritedConditional ||
    directives.some((directive) => ['if', 'else-if', 'else', 'for'].includes(directive.name))

  const unresolved =
    inheritedUnknown ||
    identity !== 'native' ||
    directives.some((directive) => !supportedDirectives.has(directive.name))

  const mayReplaceChildren = directives.some((directive) =>
    ['html', 'text', 'bind', 'model'].includes(directive.name),
  )

  const establishedChildren =
    !unresolved &&
    !mayReplaceChildren &&
    element.children.every(
      (child) =>
        child.type === NodeTypes.TEXT ||
        child.type === NodeTypes.COMMENT ||
        (child.type === NodeTypes.ELEMENT && child.tagType === ElementTypes.ELEMENT),
    )

  inlineStyles?.push(
    ...extractElementInlineStyles(
      element,
      attributes,
      source,
      identity === 'native' &&
        namespace !== undefined &&
        !unresolved &&
        !element.tag.includes('-') &&
        !attributes.some(({ name }) => name === 'is'),
      component,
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
    tagName: element.tag,
    ...(namespace !== undefined ? { namespace } : {}),
    attributes,
    attributeEvidence: createTemplateAttributeEvidence(
      attributes,
      dynamicAttributes,
      identity === 'native' &&
        namespace === 'http://www.w3.org/1999/xhtml' &&
        !unresolved &&
        directives.every(
          (directive) =>
            ['if', 'else-if', 'else', 'for', 'once', 'memo', 'pre'].includes(directive.name) ||
            (directive.name === 'bind' &&
              directive.arg?.type === NodeTypes.SIMPLE_EXPRESSION &&
              directive.arg.isStatic &&
              directive.modifiers.length === 0 &&
              directive.exp !== undefined),
        ),
    ),
    classEvidence: resolveElementClassEvidence(element, source),
    ...(dynamicAttributes.length > 0 ? { dynamicAttributes } : {}),
    ...(component ? { component } : {}),
    children: normalizeElements(
      element.children,
      source,
      component,
      conditional,
      repeated,
      unresolved || mayReplaceChildren,
      !unresolved && !mayReplaceChildren,
      inlineStyles,
    ),
    location: source.location(element.loc.start.offset, element.loc.end.offset),
  }
}

export function normalizeElements(
  children: readonly TemplateChildNode[],
  source: VueSource,
  component?: SourceLocation,
  conditional = false,
  repeated = false,
  unknown = false,
  establishedParent = false,
  inlineStyles?: InlineStyleFinding[],
): readonly MarkupElement[] {
  return children
    .filter((child) => child.type === NodeTypes.ELEMENT)
    .map((element) =>
      normalizeElement(
        element,
        source,
        component,
        conditional,
        repeated,
        unknown,
        establishedParent,
        inlineStyles,
      ),
    )
}
