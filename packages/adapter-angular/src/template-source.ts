import type { ObjectExpression, ObjectProperty } from '@babel/types'
import type { AnalysisDiagnostic, SourceLocation } from '@deansu/contracts'
import { createMetadataPropertyDiagnostic } from './metadata-diagnostic.js'
import { resolveMetadataProperty } from './metadata-property.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

type TemplateSourceResolution =
  | {
      readonly status: 'absent'
      readonly diagnostics: readonly AnalysisDiagnostic[]
    }
  | {
      readonly status: 'inline' | 'external'
      readonly property: ObjectProperty
      readonly diagnostics: readonly AnalysisDiagnostic[]
    }
  | {
      readonly status: 'unresolved'
      readonly diagnostics: readonly AnalysisDiagnostic[]
    }

export function resolveTemplateSource(
  metadata: ObjectExpression,
  source: AngularSource,
  component: SourceLocation,
): TemplateSourceResolution {
  const template = resolveMetadataProperty(metadata, 'template')
  const templateUrl = resolveMetadataProperty(metadata, 'templateUrl')
  const diagnostics: AnalysisDiagnostic[] = []

  if (template.status === 'unresolved') {
    diagnostics.push(createMetadataPropertyDiagnostic('template', template, source, component))
  }

  if (templateUrl.status === 'unresolved') {
    diagnostics.push(
      createMetadataPropertyDiagnostic('templateUrl', templateUrl, source, component),
    )
  }

  if (template.status === 'unresolved' || templateUrl.status === 'unresolved') {
    return {
      status: 'unresolved',
      diagnostics,
    }
  }

  if (template.status === 'resolved' && templateUrl.status === 'resolved') {
    const locations = [
      getNodeLocation(template.property, source),
      getNodeLocation(templateUrl.property, source),
    ]
      .filter((location): location is SourceLocation => location !== undefined)
      .sort((first, second) => first.range.start.offset - second.range.start.offset)

    const [location, ...relatedLocations] = locations

    return {
      status: 'unresolved',
      diagnostics: [
        {
          code: 'angular-ambiguous-template-source',
          severity: 'warning',
          message:
            'Angular component metadata declares both "template" and "templateUrl". The effective template source cannot be determined by static analysis.',
          source: 'angular',
          location: location ?? component,
          ...(relatedLocations.length ? { relatedLocations } : {}),
        },
      ],
    }
  }

  if (template.status === 'resolved') {
    return {
      status: 'inline',
      property: template.property,
      diagnostics,
    }
  }

  if (templateUrl.status === 'resolved') {
    return {
      status: 'external',
      property: templateUrl.property,
      diagnostics,
    }
  }

  return {
    status: 'absent',
    diagnostics,
  }
}
