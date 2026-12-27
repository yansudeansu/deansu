import type {
  AnalysisDiagnostic,
  ExternalTemplateReference,
  SourceLocation,
} from '@deansu/contracts'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'
import { extractStaticString } from './static-string.js'
import type { resolveTemplateSource } from './template-source.js'

interface ExternalTemplateResult {
  readonly externalTemplateReferences: readonly ExternalTemplateReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractExternalTemplate(
  resolution: ReturnType<typeof resolveTemplateSource>,
  source: AngularSource,
  component: SourceLocation,
): ExternalTemplateResult {
  if (resolution.status !== 'external') {
    return {
      externalTemplateReferences: [],
      diagnostics: [],
    }
  }

  const { property } = resolution
  const specifier = extractStaticString(property.value, source)

  if (!specifier) {
    return {
      externalTemplateReferences: [],
      diagnostics: [
        {
          code: 'angular-unsupported-external-template',
          severity: 'warning',
          message:
            'Angular external template specifier cannot be resolved as a static string with reliable source locations.',
          source: 'angular',
          location:
            getNodeLocation(property.value, source) ??
            getNodeLocation(property, source) ??
            component,
        },
      ],
    }
  }

  if (!specifier.value.trim()) {
    return {
      externalTemplateReferences: [],
      diagnostics: [
        {
          code: 'angular-empty-external-template-specifier',
          severity: 'warning',
          message: 'Angular external template specifier must not be empty or whitespace-only.',
          source: 'angular',
          location: specifier.location,
        },
      ],
    }
  }

  return {
    externalTemplateReferences: [
      {
        specifier: specifier.value,
        languageId: 'html',
        location: getNodeLocation(property, source) ?? specifier.location,
        specifierLocation: specifier.contentLocation,
        component,
      },
    ],
    diagnostics: [],
  }
}
