import type { StyleDeclaration } from '@deansu/contracts'

const sides = ['top', 'right', 'bottom', 'left'] as const
const borderComponents = ['width', 'style', 'color'] as const
const logicalAxes = ['block', 'inline'] as const
const logicalSides = ['block-start', 'block-end', 'inline-start', 'inline-end'] as const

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
  ...logicalSides.map(
    (side) =>
      [
        `border-${side}`,
        borderComponents.map((component) => `border-${side}-${component}`),
      ] as const,
  ),
  ...logicalAxes.flatMap((axis) => [
    [
      `border-${axis}`,
      ['start', 'end'].flatMap((edge) =>
        borderComponents.map((component) => `border-${axis}-${edge}-${component}`),
      ),
    ] as const,
    ...borderComponents.map(
      (component) =>
        [
          `border-${axis}-${component}`,
          ['start', 'end'].map((edge) => `border-${axis}-${edge}-${component}`),
        ] as const,
    ),
  ]),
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
    'font-variant',
    [
      'font-variant-ligatures',
      'font-variant-caps',
      'font-variant-alternates',
      'font-variant-numeric',
      'font-variant-east-asian',
      'font-variant-position',
      'font-variant-emoji',
    ],
  ],
  [
    'background',
    [
      'background-color',
      'background-image',
      'background-position-x',
      'background-position-y',
      'background-size',
      'background-repeat-x',
      'background-repeat-y',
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
      'font-variant-ligatures',
      'font-variant-caps',
      'font-variant-alternates',
      'font-variant-numeric',
      'font-variant-east-asian',
      'font-variant-position',
      'font-variant-emoji',
      'font-kerning',
      'font-size-adjust',
      'font-feature-settings',
      'font-language-override',
      'font-optical-sizing',
      'font-variation-settings',
      'line-height',
    ],
  ],
  ['background-position', ['background-position-x', 'background-position-y']],
  ['background-repeat', ['background-repeat-x', 'background-repeat-y']],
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
export function getAffectedPropertyNames(property: string): readonly string[] {
  return shorthandProperties.get(property) ?? [property]
}

export function getAffectedProperties(declaration: StyleDeclaration): readonly string[] {
  const property = getComparablePropertyName(declaration)

  if (property === undefined) {
    return []
  }

  return getAffectedPropertyNames(property)
}

const completeAffectedPropertyCoverage = new Set([
  'margin',
  'margin-block',
  'margin-inline',
  'padding',
  'padding-block',
  'padding-inline',
  'inset',
  'inset-block',
  'inset-inline',
  'flex',
  'flex-flow',
  'gap',
  'overflow',
  'place-content',
  'place-items',
  'place-self',
  'grid-column',
  'grid-row',
  'grid-area',
  'outline',
  'border-radius',
  'border-image',
])

// Longhands outside the supported shorthand mappings.
const knownLonghandProperties = new Set([
  'color',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'inline-size',
  'block-size',
  'min-inline-size',
  'min-block-size',
  'max-inline-size',
  'max-block-size',
  'box-sizing',
  'aspect-ratio',
  'display',
  'position',
  'z-index',
  'float',
  'clear',
  'order',
  'background-color',
  'background-image',
  'background-size',
  'background-attachment',
  'background-origin',
  'background-clip',
  'opacity',
  'visibility',
  'box-shadow',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-indent',
  'text-align-last',
  'object-fit',
  'object-position',
  'transform',
  'transform-origin',
  'translate',
  'rotate',
  'scale',
  'cursor',
  'pointer-events',
])

for (const shorthand of completeAffectedPropertyCoverage) {
  for (const property of getAffectedPropertyNames(shorthand)) {
    if (!shorthandProperties.has(property)) {
      knownLonghandProperties.add(property)
    }
  }
}

/**
 * Establishes complete coverage for supported shorthands and known longhands.
 * An unknown property must not authorize declaration-wide override.
 */
export function hasCompleteAffectedPropertyCoverage(declaration: StyleDeclaration): boolean {
  const property = getComparablePropertyName(declaration)

  return (
    property !== undefined &&
    (completeAffectedPropertyCoverage.has(property) || knownLonghandProperties.has(property))
  )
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
