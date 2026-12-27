import type { AnalysisDiagnostic, SourceLocation } from '@deansu/contracts'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'
import { extractStaticString } from './static-string.js'
import type { StaticString } from './static-string.js'
import type { resolveTemplateSource } from './template-source.js'

export interface InlineTemplate extends StaticString {
  readonly component: SourceLocation
}

interface InlineTemplateResult {
  readonly template?: InlineTemplate
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractInlineTemplate(
  resolution: ReturnType<typeof resolveTemplateSource>,
  source: AngularSource,
  component: SourceLocation,
): InlineTemplateResult {
  if (resolution.status !== 'inline') {
    return {
      diagnostics: [],
    }
  }

  const { property } = resolution
  const template = extractStaticString(property.value, source)

  if (!template) {
    return {
      diagnostics: [
        {
          code: 'angular-unsupported-inline-template',
          severity: 'warning',
          message:
            'Angular inline template content cannot be resolved as a static string with reliable source locations.',
          source: 'angular',
          location:
            getNodeLocation(property.value, source) ??
            getNodeLocation(property, source) ??
            component,
        },
      ],
    }
  }

  return {
    template: {
      ...template,
      component,
    },
    diagnostics: [],
  }
}
