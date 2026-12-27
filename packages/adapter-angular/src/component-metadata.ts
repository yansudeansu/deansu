import type { ObjectExpression } from '@babel/types'
import type { AnalysisDiagnostic, SourceLocation } from '@deansu/contracts'
import type { AngularComponent } from './component.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

interface ComponentMetadataResult {
  readonly metadata?: ObjectExpression
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function resolveComponentMetadata(
  component: AngularComponent,
  source: AngularSource,
): ComponentMetadataResult {
  const { declaration, decorators } = component

  if (decorators.length !== 1) {
    const relatedLocations = decorators
      .map((decorator) => getNodeLocation(decorator, source))
      .filter((location): location is SourceLocation => location !== undefined)

    return {
      diagnostics: [
        {
          code: 'angular-ambiguous-component-metadata',
          severity: 'warning',
          message:
            'Component metadata cannot be resolved from multiple or missing Angular component decorators.',
          source: 'angular',
          location: declaration.location,
          relatedLocations,
        },
      ],
    }
  }

  const decorator = decorators[0]

  if (!decorator || decorator.arguments.length !== 1) {
    return {
      diagnostics: [
        {
          code: 'angular-invalid-component-metadata',
          severity: 'error',
          message: 'An Angular component decorator must have exactly one metadata argument.',
          source: 'angular',
          location: (decorator && getNodeLocation(decorator, source)) ?? declaration.location,
        },
      ],
    }
  }

  const argument = decorator.arguments[0]

  if (argument?.type !== 'ObjectExpression') {
    return {
      diagnostics: [
        {
          code: 'angular-unsupported-component-metadata',
          severity: 'warning',
          message:
            'Angular component metadata must be an authored object literal for static analysis.',
          source: 'angular',
          location:
            (argument && getNodeLocation(argument, source)) ??
            getNodeLocation(decorator, source) ??
            declaration.location,
        },
      ],
    }
  }

  return {
    metadata: argument,
    diagnostics: [],
  }
}
