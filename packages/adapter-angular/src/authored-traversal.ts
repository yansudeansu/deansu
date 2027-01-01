import {
  type Block,
  type Element,
  type Expansion,
  type ExpansionCase,
  type Node,
  RecursiveVisitor,
  visitAll,
} from '@angular/compiler'
import { normalizeElementName } from './name.js'

interface AuthoredTraversalContext {
  readonly parent?: Element
  readonly conditional: boolean
  readonly repeated: boolean
  readonly unknown: boolean
}

export interface AuthoredElement extends AuthoredTraversalContext {
  readonly element: Element
}

const initialContext: AuthoredTraversalContext = {
  conditional: false,
  repeated: false,
  unknown: false,
}

const conditionalBlocks = new Set([
  'if',
  'else if',
  'else',
  'for',
  'empty',
  'switch',
  'case',
  'default',
  'defer',
  'placeholder',
  'loading',
  'error',
])

function hasStructuralDirective(element: Element): boolean {
  return element.attrs.some((attribute) => attribute.name.startsWith('*'))
}

function hasUnresolvedTemplateBoundary(element: Element): boolean {
  const name = normalizeElementName(element.name)

  return (
    name.namespace === 'http://www.w3.org/1999/xhtml' &&
    ['template', 'ng-template', 'ng-content'].includes(name.tagName)
  )
}

class AuthoredElementVisitor extends RecursiveVisitor {
  readonly elements: AuthoredElement[] = []

  override visitElement(element: Element, context: AuthoredTraversalContext): void {
    const unknown = context.unknown || hasStructuralDirective(element)

    this.elements.push({
      ...context,
      element,
      unknown,
    })

    super.visitElement(element, {
      ...context,
      parent: element,
      unknown: unknown || hasUnresolvedTemplateBoundary(element),
    })
  }

  override visitBlock(block: Block, context: AuthoredTraversalContext): void {
    visitAll(this, block.children, {
      ...context,
      conditional: context.conditional || conditionalBlocks.has(block.name),
      repeated: context.repeated || block.name === 'for',
      unknown: context.unknown || !conditionalBlocks.has(block.name),
    })
  }

  override visitExpansion(expansion: Expansion, context: AuthoredTraversalContext): void {
    visitAll(this, expansion.cases, {
      ...context,
      conditional: true,
    })
  }

  override visitExpansionCase(
    expansionCase: ExpansionCase,
    context: AuthoredTraversalContext,
  ): void {
    visitAll(this, expansionCase.expression, context)
  }
}

export function collectAuthoredElements(nodes: readonly Node[]): readonly AuthoredElement[] {
  const visitor = new AuthoredElementVisitor()

  visitAll(visitor, [...nodes], initialContext)

  return visitor.elements
}
