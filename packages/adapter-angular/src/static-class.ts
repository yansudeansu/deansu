import type { AnalysisDiagnostic, ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { createAttributeValueSource } from './attribute-value-mapping.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { extractClassTokens, type ClassWhitespaceMode } from './class-token.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

interface StaticClassResult {
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractStaticClasses(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
  classBindingScope?: ClassBindingScope,
  staticClassPrefix?: string | null,
): StaticClassResult {
  const { attribute } = resolution
  const isNgClass =
    attribute.name === 'ngClass' &&
    classBindingScope !== undefined &&
    classBindingScope !== 'native'

  const whitespaceMode: ClassWhitespaceMode =
    isNgClass || typeof staticClassPrefix === 'string' ? 'angular' : 'css'

  const hasTokens =
    whitespaceMode === 'angular'
      ? /\S/u.test(attribute.value)
      : /[^\t\n\f\r ]/.test(attribute.value)

  if (resolution.status !== 'static' || (attribute.name !== 'class' && !isNgClass) || !hasTokens) {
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

  const kind = isNgClass && classBindingScope !== 'ng-class' ? 'possible' : 'static'

  return {
    classReferences: extractClassTokens(valueSource, kind, component, whitespaceMode),
    diagnostics: [],
  }
}
