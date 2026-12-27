import {
  type Element,
  type Expansion,
  type ExpansionCase,
  type Node,
  RecursiveVisitor,
  visitAll,
} from '@angular/compiler'

export interface AuthoredElement {
  readonly element: Element
  readonly parent?: Element
}

class AuthoredElementVisitor extends RecursiveVisitor {
  readonly elements: AuthoredElement[] = []

  override visitElement(element: Element, parent: Element | null | undefined): void {
    this.elements.push({
      element,
      ...(parent != null ? { parent } : {}),
    })

    super.visitElement(element, element)
  }

  override visitExpansion(expansion: Expansion, parent: Element | null | undefined): void {
    visitAll(this, expansion.cases, parent)
  }

  override visitExpansionCase(
    expansionCase: ExpansionCase,
    parent: Element | null | undefined,
  ): void {
    visitAll(this, expansionCase.expression, parent)
  }
}

export function collectAuthoredElements(nodes: readonly Node[]): readonly AuthoredElement[] {
  const visitor = new AuthoredElementVisitor()

  visitAll(visitor, [...nodes], undefined)

  return visitor.elements
}
