import type { AST, Attribute } from '@angular/compiler'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export function createUnresolvedClassReference(
  attribute: Attribute,
  source: AngularTemplateSource,
  component?: SourceLocation,
  preserveAttribute = false,
): ClassReference {
  const span =
    !preserveAttribute && attribute.valueSpan !== undefined && attribute.value.trim().length > 0
      ? attribute.valueSpan
      : attribute.sourceSpan

  const start = span.start.offset
  const end = span.end.offset

  return {
    kind: 'unresolved',
    expression: source.read(start, end),
    location: source.location(start, end),
    ...(component === undefined ? {} : { component }),
  }
}

export function createUnresolvedExpressionReference(
  expression: AST,
  source: AngularAttributeValueSource,
  component?: SourceLocation,
): ClassReference | undefined {
  const { start, end } = expression.span

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start ||
    end > source.value.length
  ) {
    return undefined
  }

  return {
    kind: 'unresolved',
    expression: source.read(start, end),
    location: source.location(start, end),
    ...(component === undefined ? {} : { component }),
  }
}
