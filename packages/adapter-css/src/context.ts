import type { Atrule } from 'css-tree'

import { getRequiredMediaType } from './media-type.js'
import type { CssRuleContext } from './rule.js'
import type { CssSourceReader } from './source.js'

export function extendRuleContext(
  node: Atrule,
  source: CssSourceReader,
  context: CssRuleContext,
): CssRuleContext | undefined {
  if (!node.block) {
    return undefined
  }

  const name = node.name.toLowerCase()
  const atRule = source.read(node)
  const block = source.read(node.block)

  const startOffset = atRule.location.range.start.offset
  const endOffset = block.location.range.start.offset

  const header = {
    text: atRule.text.slice(0, endOffset - startOffset),
    location: source.resolveLocation(startOffset, endOffset),
  }

  switch (name) {
    case 'media':
    case 'supports':
    case 'container':
    case 'starting-style': {
      const mediaType = name === 'media' ? getRequiredMediaType(node.prelude) : undefined

      return {
        ...context,
        conditions: [
          ...context.conditions,
          {
            kind: name === 'starting-style' ? 'other' : name,
            ...header,
            ...(mediaType !== undefined ? { mediaType } : {}),
          },
        ],
      }
    }

    case 'layer':
      return {
        ...context,
        layers: [
          ...context.layers,
          {
            name: node.prelude ? source.read(node.prelude).text : null,
            location: header.location,
          },
        ],
      }

    case 'scope':
      return {
        ...context,
        scopes: [
          ...context.scopes.filter((scope) => scope.kind !== 'global'),
          {
            kind: 'css-scope',
            ...header,
          },
        ],
      }

    default:
      return undefined
  }
}
