import type { MarkupContext, MarkupTarget } from './markup-context.js'
import { getSourceLocationKey } from './style-identity.js'

/**
 * Identifies an authored markup interpretation independently of
 * analysis object identity and project document ordering.
 */
export function getMarkupContextKey(context: MarkupContext): string {
  if (context.kind === 'document') {
    return JSON.stringify(['document', context.documentUri])
  }

  const { reference } = context.analysis

  return JSON.stringify([
    'external-template',
    context.documentUri,
    context.ownerUri,
    getSourceLocationKey(reference.component),
    getSourceLocationKey(reference.location),
    ...(reference.frameworkId === undefined ? [] : [reference.frameworkId]),
  ])
}

/**
 * Identifies an element within its markup interpretation.
 *
 * Structural indices distinguish implicit elements and repeated
 * source locations without inventing authored source ranges.
 * Keys are snapshot identities, not persistent edit-tracking IDs.
 */
export function getMarkupTargetKey(target: MarkupTarget): string {
  const { context, element, path } = target
  const indices: number[] = []
  let siblings = context.elements

  for (const member of path) {
    const index = siblings.indexOf(member)

    if (index < 0 || siblings.lastIndexOf(member) !== index) {
      throw new Error('Invalid contextual markup target path')
    }

    indices.push(index)
    siblings = member.children
  }

  if (path.at(-1) !== element) {
    throw new Error('Contextual markup target does not match its path')
  }

  return JSON.stringify([
    getMarkupContextKey(context),
    element.origin === 'authored' ? getSourceLocationKey(element.location) : null,
    indices,
  ])
}
