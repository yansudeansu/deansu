import type { ObjectExpression, ObjectProperty } from '@babel/types'
import type { AnalysisDiagnostic, SourceLocation } from '@deansu/contracts'
import { createMetadataPropertyDiagnostic } from './metadata-diagnostic.js'
import { resolveMetadataProperty } from './metadata-property.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

type ExternalStyleSourceResolution =
  | {
      readonly status: 'absent' | 'unresolved'
      readonly diagnostics: readonly AnalysisDiagnostic[]
    }
  | {
      readonly status: 'single' | 'multiple'
      readonly property: ObjectProperty
      readonly diagnostics: readonly AnalysisDiagnostic[]
    }

export function resolveExternalStyleSource(
  metadata: ObjectExpression,
  source: AngularSource,
  component: SourceLocation,
): ExternalStyleSourceResolution {
  const single = resolveMetadataProperty(metadata, 'styleUrl')
  const multiple = resolveMetadataProperty(metadata, 'styleUrls')
  const diagnostics: AnalysisDiagnostic[] = []

  if (single.status === 'unresolved') {
    diagnostics.push(createMetadataPropertyDiagnostic('styleUrl', single, source, component))
  }

  if (multiple.status === 'unresolved') {
    diagnostics.push(createMetadataPropertyDiagnostic('styleUrls', multiple, source, component))
  }

  if (single.status === 'unresolved' || multiple.status === 'unresolved') {
    return {
      status: 'unresolved',
      diagnostics,
    }
  }

  if (single.status === 'resolved' && multiple.status === 'resolved') {
    const locations = [single.property, multiple.property]
      .map((property) => getNodeLocation(property, source))
      .filter((location): location is SourceLocation => location !== undefined)
      .sort((left, right) => left.range.start.offset - right.range.start.offset)

    const [location, ...relatedLocations] = locations

    return {
      status: 'unresolved',
      diagnostics: [
        {
          code: 'angular-ambiguous-external-style-source',
          severity: 'warning',
          message:
            'Angular component metadata declares both "styleUrl" and "styleUrls". The effective external stylesheet collection cannot be determined by static analysis.',
          source: 'angular',
          location: location ?? component,
          ...(relatedLocations.length ? { relatedLocations } : {}),
        },
      ],
    }
  }

  if (single.status === 'resolved') {
    return {
      status: 'single',
      property: single.property,
      diagnostics,
    }
  }

  if (multiple.status === 'resolved') {
    return {
      status: 'multiple',
      property: multiple.property,
      diagnostics,
    }
  }

  return {
    status: 'absent',
    diagnostics,
  }
}
