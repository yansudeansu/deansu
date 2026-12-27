import {
  type ParseSourceSpan,
  type TmplAstBoundAttribute,
  type TmplAstNode,
  TmplAstRecursiveVisitor,
  tmplAstVisitAll,
} from '@angular/compiler'

export interface AngularBindingIndex {
  get(span: ParseSourceSpan): readonly TmplAstBoundAttribute[]
}

function createSpanKey(span: ParseSourceSpan): string {
  return `${span.start.offset}:${span.end.offset}`
}

class BindingIndexVisitor extends TmplAstRecursiveVisitor {
  readonly bindings = new Map<string, TmplAstBoundAttribute[]>()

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
  }
}
