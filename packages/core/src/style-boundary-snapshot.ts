import type {
  ScopeAttributeCandidate,
  SelectorBoundary,
  StyleBoundaryFindings,
} from '@deansu/contracts'
import { snapshotEvidence } from './analysis-snapshot.js'
import { snapshotLocation } from './snapshot.js'

function snapshotSelectorBoundary(boundary: SelectorBoundary): SelectorBoundary {
  return Object.freeze({
    ...boundary,
    selectorLocation: snapshotLocation(boundary.selectorLocation),
    location: snapshotLocation(boundary.location),
    owner: snapshotLocation(boundary.owner),
    ...(boundary.argumentLocation
      ? { argumentLocation: snapshotLocation(boundary.argumentLocation) }
      : {}),
    evidence: snapshotEvidence(boundary.evidence),
  })
}

function snapshotScopeAttribute(attribute: ScopeAttributeCandidate): ScopeAttributeCandidate {
  return Object.freeze({
    ...attribute,
    location: snapshotLocation(attribute.location),
    selectorLocation: snapshotLocation(attribute.selectorLocation),
    evidence: snapshotEvidence(attribute.evidence),
  })
}

export function snapshotStyleBoundaryFindings(
  findings: StyleBoundaryFindings,
): StyleBoundaryFindings {
  return Object.freeze({
    boundaries: Object.freeze(findings.boundaries.map(snapshotSelectorBoundary)),
    scopeAttributes: Object.freeze(findings.scopeAttributes.map(snapshotScopeAttribute)),
  })
}
