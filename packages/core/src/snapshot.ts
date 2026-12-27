import type { SourceLocation, StyleProvenance, StyleScope } from '@deansu/contracts'

export type SourceLocationMapper = (location: SourceLocation) => SourceLocation

export function snapshotLocation(location: SourceLocation): SourceLocation {
  return Object.freeze({
    uri: location.uri,
    range: Object.freeze({
      start: Object.freeze({ ...location.range.start }),
      end: Object.freeze({ ...location.range.end }),
    }),
  })
}

export function mapSnapshotLocation(
  location: SourceLocation,
  mapLocation?: SourceLocationMapper,
): SourceLocation {
  return snapshotLocation(mapLocation ? mapLocation(location) : location)
}

export function snapshotScope(scope: StyleScope, mapLocation?: SourceLocationMapper): StyleScope {
  switch (scope.kind) {
    case 'component':
      return Object.freeze({
        ...scope,
        owner: mapSnapshotLocation(scope.owner, mapLocation),
      })

    case 'css-scope':
      return Object.freeze({
        ...scope,
        location: mapSnapshotLocation(scope.location, mapLocation),
      })

    case 'shadow-root':
      return Object.freeze({
        ...scope,
        ...(scope.owner ? { owner: mapSnapshotLocation(scope.owner, mapLocation) } : {}),
      })

    case 'global':
    case 'css-module':
    case 'unknown':
      return Object.freeze({ ...scope })
  }
}

export function snapshotProvenance(
  provenance: StyleProvenance,
  mapLocation?: SourceLocationMapper,
): StyleProvenance {
  if (provenance.kind === 'generated') {
    return Object.freeze({
      ...provenance,
      originalLocations: Object.freeze(
        provenance.originalLocations.map((location) => mapSnapshotLocation(location, mapLocation)),
      ),
    })
  }

  return Object.freeze({ ...provenance })
}
