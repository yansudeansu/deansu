import type { StyleDeclaration } from '@deansu/contracts'
import { ident, type Declaration } from 'css-tree'

import type { CssSourceReader } from './source.js'

function normalizePropertyName(property: string): string {
  const name = ident.decode(property)

  return name.startsWith('--')
    ? name
    : name.replace(/[A-Z]/g, (character) => character.toLowerCase())
}

export function normalizeDeclaration(
  declaration: Declaration,
  source: CssSourceReader,
): StyleDeclaration {
  const { text, location } = source.read(declaration)
  const value = source.read(declaration.value)
  const startOffset = location.range.start.offset

  return {
    property: declaration.property,
    normalizedProperty: normalizePropertyName(declaration.property),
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
