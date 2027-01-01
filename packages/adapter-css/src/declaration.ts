import type { CssWideKeyword, DeclarationValueEvidence, StyleDeclaration } from '@deansu/contracts'
import { ident, lexer, type Declaration } from 'css-tree'

import type { CssSourceReader } from './source.js'

function normalizePropertyName(property: string): string {
  const name = ident.decode(property)

  return name.startsWith('--')
    ? name
    : name.replace(/[A-Z]/g, (character) => character.toLowerCase())
}

/**
 * Grammar matching does not establish runtime or computed-value validity.
 * Unsupported grammar and deferred substitution remain unresolved.
 */
function evaluateDeclarationValue(
  property: string,
  declaration: Declaration,
): DeclarationValueEvidence {
  if (property.startsWith('--') || declaration.value.type === 'Raw') {
    return 'unresolved'
  }

  try {
    const result = lexer.matchProperty(property, declaration.value)

    if (result.matched !== null) {
      return 'grammar-matched'
    }

    return result.error && 'mismatchOffset' in result.error ? 'grammar-mismatch' : 'unresolved'
  } catch {
    return 'unresolved'
  }
}

function getCssWideKeyword(declaration: Declaration): CssWideKeyword | undefined {
  if (declaration.value.type !== 'Value') {
    return undefined
  }

  const children = declaration.value.children.toArray()
  const child = children[0]

  if (children.length !== 1 || child?.type !== 'Identifier') {
    return undefined
  }

  const keyword = ident.decode(child.name).replace(/[A-Z]/g, (character) => character.toLowerCase())

  switch (keyword) {
    case 'initial':
    case 'inherit':
    case 'unset':
    case 'revert':
    case 'revert-layer':
      return keyword
    default:
      return undefined
  }
}

export function normalizeDeclaration(
  declaration: Declaration,
  source: CssSourceReader,
): StyleDeclaration {
  const { text, location } = source.read(declaration)
  const value = source.read(declaration.value)
  const startOffset = location.range.start.offset
  const normalizedProperty = normalizePropertyName(declaration.property)
  const cssWideKeyword = getCssWideKeyword(declaration)

  return {
    property: declaration.property,
    normalizedProperty,
    valueEvidence: evaluateDeclarationValue(normalizedProperty, declaration),
    ...(cssWideKeyword !== undefined && { cssWideKeyword }),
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
