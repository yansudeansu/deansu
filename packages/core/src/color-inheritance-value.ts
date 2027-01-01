export type ColorInheritanceValueKind = 'inherit' | 'declaration' | 'initial' | 'unresolved'

/**
 * Classifies supported author color inheritance values.
 *
 * Declaration values are neither validated nor computed.
 */
export function classifyColorInheritanceValue(
  authoredValue: string | undefined,
  root: boolean,
): ColorInheritanceValueKind {
  const value = authoredValue?.trim().toLowerCase()

  switch (value) {
    case undefined:
    case 'inherit':
    case 'unset':
    case 'currentcolor':
      return root ? 'initial' : 'inherit'

    case 'initial':
      return 'initial'

    case '':
    case 'revert':
    case 'revert-layer':
      return 'unresolved'

    default:
      if (value.includes('\\') || value.includes('/*') || /(?:var|env|attr)\(/.test(value)) {
        return 'unresolved'
      }

      return 'declaration'
  }
}
