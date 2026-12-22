import type { StyleDeclaration } from '@deansu/contracts'
import type { Declaration } from 'css-tree'

import type { CssSourceReader } from './source.js'

export function normalizeDeclaration(
  declaration: Declaration,
  source: CssSourceReader,
): StyleDeclaration {
  const { text, location } = source.read(declaration)
  const value = source.read(declaration.value)
  const startOffset = location.range.start.offset

  return {
    property: declaration.property,
    value: value.text,
    important: declaration.important === true,
    location,
    ...(text.startsWith(declaration.property) && {
      propertyLocation: source.resolveLocation(
        startOffset,
        startOffset + declaration.property.length,
      ),
    }),
    valueLocation: value.location,
    provenance: { kind: 'authored' },
  }
}
