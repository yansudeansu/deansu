import type { JSXElement } from '@babel/types'
import type { ComponentReference, SourceLocation } from '@deansu/contracts'
import { getJSXName, isPotentialComponentName } from './name.js'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

export function extractComponentReference(
  node: JSXElement,
  source: ReactSource,
  component?: SourceLocation,
): ComponentReference | undefined {
  const nameNode = node.openingElement.name

  if (!isPotentialComponentName(nameNode)) {
    return undefined
  }

  const location = getNodeLocation(node, source)
  const nameLocation = getNodeLocation(nameNode, source)

  if (!location || !nameLocation) {
    return undefined
  }

  return {
    name: getJSXName(nameNode),
    location,
    nameLocation,
    ...(component ? { component } : {}),
    evidence: {
      kind: 'source',
      reason: 'Authored JSX reference using a potential component name',
      locations: [nameLocation],
    },
  }
}
