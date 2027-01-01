import type { MarkupElement } from '@deansu/contracts'

export type MarkupRelationshipEvidence = 'established' | 'uncertain'

/**
 * Evaluates a direct authored parent-child relationship.
 *
 * Authored connectivity alone does not establish a rendered
 * relationship across template or component boundaries.
 */
export function evaluateMarkupParent(
  parent: MarkupElement,
  child: MarkupElement,
): MarkupRelationshipEvidence {
  if (
    parent === child ||
    parent.children.indexOf(child) === -1 ||
    parent.children.indexOf(child) !== parent.children.lastIndexOf(child) ||
    parent.identity !== 'native' ||
    child.identity !== 'native' ||
    parent.structuralEvidence?.presence !== 'established' ||
    child.structuralEvidence?.presence !== 'established' ||
    child.structuralEvidence.parent !== 'established'
  ) {
    return 'uncertain'
  }

  return 'established'
}

/**
 * Evaluates every relationship in an authored ancestor path.
 *
 * A single element does not establish an external parent.
 */
export function evaluateMarkupAncestorPath(
  path: readonly MarkupElement[],
): MarkupRelationshipEvidence {
  if (path.length < 2 || new Set(path).size !== path.length) {
    return 'uncertain'
  }

  for (let index = 1; index < path.length; index += 1) {
    const parent = path[index - 1]
    const child = path[index]

    if (!parent || !child || evaluateMarkupParent(parent, child) !== 'established') {
      return 'uncertain'
    }
  }

  return 'established'
}

/**
 * Establishes an element sibling sequence only when the
 * complete authored child sequence is supported.
 */
export function evaluateMarkupSiblingSequence(parent: MarkupElement): MarkupRelationshipEvidence {
  if (
    parent.identity !== 'native' ||
    parent.structuralEvidence?.presence !== 'established' ||
    parent.structuralEvidence.children !== 'established' ||
    new Set(parent.children).size !== parent.children.length
  ) {
    return 'uncertain'
  }

  for (const child of parent.children) {
    if (
      evaluateMarkupParent(parent, child) !== 'established' ||
      child.structuralEvidence?.multiplicity !== 'single'
    ) {
      return 'uncertain'
    }
  }

  return 'established'
}
