import { traverse } from '@babel/types'
import type { JSXElement, Node } from '@babel/types'
import type { File } from '@babel/parser'
import type {
  ClassReference,
  ComponentDeclaration,
  ComponentReference,
  InlineStyleFinding,
  MarkupElement,
} from '@deansu/contracts'
import { extractClassReferences } from './class-reference.js'
import { findComponentOwner } from './component-owner.js'
import { extractComponentReference } from './component-reference.js'
import { findJSXParent } from './element-parent.js'
import { normalizeElement } from './element.js'
import { resolveElementNamespace } from './element-namespace.js'
import { resolveStructuralEvidence } from './structural-evidence.js'
import { extractInlineStyles } from './inline-style.js'
import { createJSXStringMapper } from './jsx-string.js'
import type { ReactSource } from './source.js'

interface MarkupDiscoveryResult {
  readonly elements: readonly MarkupElement[]
  readonly classReferences: readonly ClassReference[]
  readonly componentReferences: readonly ComponentReference[]
  readonly inlineStyles: readonly InlineStyleFinding[]
}

export function discoverMarkup(
  ast: File,
  source: ReactSource,
  implementations: ReadonlyMap<Node, ComponentDeclaration>,
): MarkupDiscoveryResult {
  const elements: MarkupElement[] = []
  const classReferences: ClassReference[] = []
  const componentReferences: ComponentReference[] = []
  const inlineStyles: InlineStyleFinding[] = []
  const childrenByParent = new Map<JSXElement, MarkupElement[]>()
  const mapString = createJSXStringMapper()

  traverse(ast, {
    enter(node, ancestors) {
      if (node.type !== 'JSXElement') {
        return
      }

      const component = findComponentOwner(ancestors, implementations)
      const reference = extractComponentReference(node, source, component)

      if (reference) {
        componentReferences.push(reference)
      }

      classReferences.push(
        ...extractClassReferences(node.openingElement, source, mapString, component),
      )

      inlineStyles.push(...extractInlineStyles(node, source, component))
    },

    exit(node, ancestors) {
      if (node.type !== 'JSXElement') {
        return
      }

      const children = childrenByParent.get(node) ?? []
      const component = findComponentOwner(ancestors, implementations)
      const normalized = normalizeElement(node, source, children, component)

      childrenByParent.delete(node)

      if (!normalized) {
        elements.push(...children)
        return
      }

      const namespace = resolveElementNamespace(node, ancestors)

      const element: MarkupElement = {
        ...normalized,
        ...(namespace !== undefined ? { namespace } : {}),
        structuralEvidence: resolveStructuralEvidence(node, normalized, ancestors, implementations),
      }

      const parent = findJSXParent(ancestors)

      if (!parent) {
        elements.push(element)
        return
      }

      const siblings = childrenByParent.get(parent)

      if (siblings) {
        siblings.push(element)
      } else {
        childrenByParent.set(parent, [element])
      }
    },
  })

  elements.sort(
    (left, right) =>
      (left.location?.range.start.offset ?? 0) - (right.location?.range.start.offset ?? 0),
  )

  classReferences.sort(
    (left, right) => left.location.range.start.offset - right.location.range.start.offset,
  )

  inlineStyles.sort(
    (left, right) => left.location.range.start.offset - right.location.range.start.offset,
  )

  return { elements, classReferences, componentReferences, inlineStyles }
}
