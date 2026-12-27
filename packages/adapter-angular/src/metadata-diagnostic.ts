import type { AnalysisDiagnostic, SourceLocation } from '@deansu/contracts'
import type { resolveMetadataProperty } from './metadata-property.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

type UnresolvedMetadataProperty = Extract<
  ReturnType<typeof resolveMetadataProperty>,
  { status: 'unresolved' }
>

export function createMetadataPropertyDiagnostic(
  name: string,
  resolution: UnresolvedMetadataProperty,
  source: AngularSource,
  fallbackLocation: SourceLocation,
): AnalysisDiagnostic {
  const locations = resolution.entries
    .map((entry) => getNodeLocation(entry, source))
    .filter((location): location is SourceLocation => location !== undefined)

  const [location, ...relatedLocations] = locations

  const evidence = {
    severity: 'warning' as const,
    source: 'angular',
    location: location ?? fallbackLocation,
    ...(relatedLocations.length ? { relatedLocations } : {}),
  }

  switch (resolution.reason) {
    case 'duplicate':
      return {
        ...evidence,
        code: 'angular-duplicate-metadata-property',
        message: `Angular component metadata property "${name}" has multiple authored declarations.`,
      }

    case 'unknown-assignment':
      return {
        ...evidence,
        code: 'angular-unresolved-metadata-property',
        message: `Angular component metadata property "${name}" cannot be resolved because a spread or computed property may provide or override it.`,
      }

    case 'unsupported-property':
      return {
        ...evidence,
        code: 'angular-unsupported-metadata-property',
        message: `Angular component metadata property "${name}" uses an unsupported property declaration.`,
      }
  }
}
