import type { StyleCondition } from '@deansu/contracts'
import { ident, type Atrule, type CssNode } from 'css-tree'

function getQueryMediaType(query: CssNode): StyleCondition['mediaType'] {
  if (
    query.type !== 'MediaQuery' ||
    query.mediaType === null ||
    (query.modifier !== null && ident.decode(query.modifier).toLowerCase() !== 'only')
  ) {
    return undefined
  }

  const mediaType = ident.decode(query.mediaType).toLowerCase()

  return mediaType === 'screen' || mediaType === 'print' ? mediaType : undefined
}

/**
 * Identifies a media type required by every alternative in a media query list.
 */
export function getRequiredMediaType(prelude: Atrule['prelude']): StyleCondition['mediaType'] {
  if (prelude?.type !== 'AtrulePrelude') {
    return undefined
  }

  const children = prelude.children.toArray()
  const [list] = children

  if (children.length !== 1 || list?.type !== 'MediaQueryList') {
    return undefined
  }

  const [first, ...remaining] = list.children.toArray().map(getQueryMediaType)

  return first !== undefined && remaining.every((mediaType) => mediaType === first)
    ? first
    : undefined
}
