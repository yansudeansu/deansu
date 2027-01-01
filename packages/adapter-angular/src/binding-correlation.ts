import { ASTWithSource, type Attribute, type TmplAstBoundAttribute } from '@angular/compiler'
import type { AngularAttributeBindingIndex } from './binding-index.js'

export type BindingCorrelationResult =
  | {
      readonly status: 'missing'
    }
  | {
      readonly status: 'unresolved'
      readonly reason:
        | 'ambiguous-candidates'
        | 'unsupported-expression'
        | 'malformed-expression'
        | 'expression-source-mismatch'
    }
  | {
      readonly status: 'resolved'
      readonly binding: TmplAstBoundAttribute
      readonly expression: ASTWithSource
    }

export function correlateBinding(
  attribute: Attribute,
  index: AngularAttributeBindingIndex,
): BindingCorrelationResult {
  const candidates = index.get(attribute.sourceSpan)
  const [binding] = candidates

  if (binding === undefined) {
    return { status: 'missing' }
  }

  if (candidates.some((candidate) => candidate !== binding)) {
    return {
      status: 'unresolved',
      reason: 'ambiguous-candidates',
    }
  }

  const expression = binding.value

  if (!(expression instanceof ASTWithSource)) {
    return {
      status: 'unresolved',
      reason: 'unsupported-expression',
    }
  }

  if (expression.errors.length > 0) {
    return {
      status: 'unresolved',
      reason: 'malformed-expression',
    }
  }

  if (expression.source !== attribute.value) {
    return {
      status: 'unresolved',
      reason: 'expression-source-mismatch',
    }
  }

  return {
    status: 'resolved',
    binding,
    expression,
  }
}
