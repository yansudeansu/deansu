import {
  type Element,
  type ParseSourceSpan,
  type TmplAstBoundAttribute,
  type TmplAstElement,
  type TmplAstTemplate,
  type TmplAstNode,
  TmplAstRecursiveVisitor,
  tmplAstVisitAll,
} from '@angular/compiler'

export type AngularTransformedElement = TmplAstElement | TmplAstTemplate

export interface AngularAttributeBindingIndex {
  get(span: ParseSourceSpan): readonly TmplAstBoundAttribute[]
}

export interface AngularBindingIndex extends AngularAttributeBindingIndex {
  getElements(element: Element): readonly AngularTransformedElement[]
}

function createSpanKey(span: ParseSourceSpan): string {
  return `${span.start.offset}:${span.end.offset}`
}

function createElementKey(
  kind: 'element' | 'template',
  name: string,
  node: {
    readonly sourceSpan: ParseSourceSpan
    readonly startSourceSpan: ParseSourceSpan
    readonly endSourceSpan?: ParseSourceSpan | null
  },
): string {
  return JSON.stringify([
    kind,
    name,
    createSpanKey(node.sourceSpan),
    createSpanKey(node.startSourceSpan),
    node.endSourceSpan == null ? null : createSpanKey(node.endSourceSpan),
  ])
}

class BindingIndexVisitor extends TmplAstRecursiveVisitor {
  readonly bindings = new Map<string, TmplAstBoundAttribute[]>()
  readonly elements = new Map<string, AngularTransformedElement[]>()

  private recordElement(
    kind: 'element' | 'template',
    name: string,
    node: AngularTransformedElement,
  ): void {
    const key = createElementKey(kind, name, node)
    const candidates = this.elements.get(key)

    if (candidates === undefined) {
      this.elements.set(key, [node])
    } else {
      candidates.push(node)
    }
  }

  override visitElement(element: TmplAstElement): void {
    this.recordElement('element', element.name, element)
    super.visitElement(element)
  }

  override visitTemplate(template: TmplAstTemplate): void {
    if (template.tagName !== null) {
      this.recordElement('template', template.tagName, template)
    }

    super.visitTemplate(template)
  }

  override visitBoundAttribute(attribute: TmplAstBoundAttribute): void {
    const key = createSpanKey(attribute.sourceSpan)
    const candidates = this.bindings.get(key)

    if (candidates === undefined) {
      this.bindings.set(key, [attribute])
    } else {
      candidates.push(attribute)
    }
  }
}

export function createBindingIndex(nodes: readonly TmplAstNode[]): AngularBindingIndex {
  const visitor = new BindingIndexVisitor()

  tmplAstVisitAll(visitor, [...nodes])

  return {
    get(span) {
      return visitor.bindings.get(createSpanKey(span)) ?? []
    },
    getElements(element) {
      const kind = element.name === 'ng-template' ? 'template' : 'element'

      return visitor.elements.get(createElementKey(kind, element.name, element)) ?? []
    },
  }
}
