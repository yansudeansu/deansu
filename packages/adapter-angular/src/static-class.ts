import type { AnalysisDiagnostic, ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { createAttributeValueSource } from './attribute-value-mapping.js'
import { extractClassTokens } from './class-token.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

interface StaticClassResult {
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractStaticClasses(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
): StaticClassResult {
  const { attribute } = resolution

  if (
    resolution.status !== 'static' ||
    attribute.name !== 'class' ||
    !/[^\t\n\f\r ]/.test(attribute.value)
  ) {
    return {
      classReferences: [],
      diagnostics: [],
    }
  }

  const span = attribute.valueSpan

  if (span === undefined) {
    return {
      classReferences: [],
      diagnostics: [
        {
          code: 'angular-class-source-missing',
          severity: 'warning',
          message: 'Unable to locate the original class attribute value',
          source: 'angular',
          location: source.location(
            attribute.sourceSpan.start.offset,
            attribute.sourceSpan.end.offset,
          ),
        },
      ],
    }
  }

  const valueSource = createAttributeValueSource(attribute, source)

  if (valueSource === undefined) {
    return {
      classReferences: [],
      diagnostics: [
        {
          code: 'angular-class-source-mismatch',
          severity: 'warning',
          message: 'Unable to map the normalized class value to its original source',
          source: 'angular',
          location: source.location(span.start.offset, span.end.offset),
        },
      ],
    }
  }

  return {
    classReferences: extractClassTokens(valueSource, 'static', component),
    diagnostics: [],
  }
}
