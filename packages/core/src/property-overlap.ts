import type { StyleDeclaration } from '@deansu/contracts'

const sides = ['top', 'right', 'bottom', 'left'] as const
const borderComponents = ['width', 'style', 'color'] as const

const borderImageProperties = [
  'border-image-source',
  'border-image-slice',
  'border-image-width',
  'border-image-outset',
  'border-image-repeat',
]

const shorthandProperties = new Map<string, readonly string[]>([
  ['margin', sides.map((side) => `margin-${side}`)],
  ['padding', sides.map((side) => `padding-${side}`)],
  ['inset', sides],
  ['margin-block', ['margin-block-start', 'margin-block-end']],
  ['margin-inline', ['margin-inline-start', 'margin-inline-end']],
  ['padding-block', ['padding-block-start', 'padding-block-end']],
  ['padding-inline', ['padding-inline-start', 'padding-inline-end']],
  ['inset-block', ['inset-block-start', 'inset-block-end']],
  ['inset-inline', ['inset-inline-start', 'inset-inline-end']],
  [
    'border',
    [
      ...sides.flatMap((side) =>
        borderComponents.map((component) => `border-${side}-${component}`),
      ),
      ...borderImageProperties,
    ],
  ],
  ...sides.map(
    (side) =>
      [
        `border-${side}`,
        borderComponents.map((component) => `border-${side}-${component}`),
      ] as const,
  ),
  ...borderComponents.map(
    (component) =>
      [`border-${component}`, sides.map((side) => `border-${side}-${component}`)] as const,
  ),
  ['border-image', borderImageProperties],
  [
    'border-radius',
    [
      'border-top-left-radius',
      'border-top-right-radius',
      'border-bottom-right-radius',
      'border-bottom-left-radius',
    ],
  ],
  ['outline', ['outline-width', 'outline-style', 'outline-color']],
  [
    'background',
    [
      'background-color',
      'background-image',
      'background-position',
      'background-size',
      'background-repeat',
      'background-origin',
      'background-clip',
      'background-attachment',
    ],
  ],
  [
    'font',
    [
      'font-family',
      'font-size',
      'font-style',
      'font-weight',
      'font-stretch',
      'font-variant',
      'line-height',
    ],
  ],
  ['flex', ['flex-grow', 'flex-shrink', 'flex-basis']],
  ['flex-flow', ['flex-direction', 'flex-wrap']],
  ['gap', ['row-gap', 'column-gap']],
  ['overflow', ['overflow-x', 'overflow-y']],
  ['place-content', ['align-content', 'justify-content']],
  ['place-items', ['align-items', 'justify-items']],
  ['place-self', ['align-self', 'justify-self']],
  ['grid-column', ['grid-column-start', 'grid-column-end']],
  ['grid-row', ['grid-row-start', 'grid-row-end']],
  ['grid-area', ['grid-row-start', 'grid-column-start', 'grid-row-end', 'grid-column-end']],
  ['list-style', ['list-style-type', 'list-style-position', 'list-style-image']],
  [
    'text-decoration',
    [
      'text-decoration-line',
      'text-decoration-color',
      'text-decoration-style',
      'text-decoration-thickness',
    ],
  ],
])

export function getComparablePropertyName(declaration: StyleDeclaration): string | undefined {
  const name = declaration.normalizedProperty ?? declaration.property

  if (name.length === 0 || (declaration.normalizedProperty === undefined && name.includes('\\'))) {
    return undefined
  }

  return name.startsWith('--')
    ? name
    : name.replace(/[A-Z]/g, (character) => character.toLowerCase())
}

/**
 * Returns the known properties affected by a declaration.
 *
 * Shorthand coverage is intentionally limited to supported mappings.
 */
export function getAffectedProperties(declaration: StyleDeclaration): readonly string[] {
  const property = getComparablePropertyName(declaration)

  if (property === undefined) {
    return []
  }

  return shorthandProperties.get(property) ?? [property]
}

/**
 * Finds known overlapping properties between declarations.
 */
export function getOverlappingProperties(
  first: StyleDeclaration,
  second: StyleDeclaration,
): readonly string[] {
  const secondProperties = new Set(getAffectedProperties(second))

  return getAffectedProperties(first)
    .filter((property) => secondProperties.has(property))
    .toSorted()
}
