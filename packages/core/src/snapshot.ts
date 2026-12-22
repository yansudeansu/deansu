import type { SourceLocation, StyleProvenance, StyleScope } from '@deansu/contracts'

export function snapshotLocation(location: SourceLocation): SourceLocation {
  return Object.freeze({
    uri: location.uri,
    range: Object.freeze({
      start: Object.freeze({ ...location.range.start }),
      end: Object.freeze({ ...location.range.end }),
    }),
  })
}

export function snapshotScope(scope: StyleScope): StyleScope {
  switch (scope.kind) {
    case 'component':
      return Object.freeze({
        ...scope,
        owner: snapshotLocation(scope.owner),
      })

    case 'css-scope':
      return Object.freeze({
        ...scope,
        location: snapshotLocation(scope.location),
      })

    case 'shadow-root':
      return Object.freeze({
        ...scope,
        ...(scope.owner ? { owner: snapshotLocation(scope.owner) } : {}),
      })

    case 'global':
    case 'css-module':
    case 'unknown':
      return Object.freeze({ ...scope })
  }
}

export function snapshotProvenance(provenance: StyleProvenance): StyleProvenance {
  if (provenance.kind === 'generated') {
    return Object.freeze({
      ...provenance,
      originalLocations: Object.freeze(provenance.originalLocations.map(snapshotLocation)),
    })
  }

  return Object.freeze({ ...provenance })
}
