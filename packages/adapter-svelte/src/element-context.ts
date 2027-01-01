import type { ClassAttributeContext } from './class-attribute-kind.js'
import type { SvelteTemplateElement } from './template.js'

export type ElementNamespace = 'html' | 'svg' | 'mathml' | 'unknown'

// Element name classification follows Svelte 5.63.0.
// Keep this independent of private compiler imports.
const svgElements = new Set([
  'altGlyph',
  'altGlyphDef',
  'altGlyphItem',
  'animate',
  'animateColor',
  'animateMotion',
  'animateTransform',
  'circle',
  'clipPath',
  'color-profile',
  'cursor',
  'defs',
  'desc',
  'discard',
  'ellipse',
  'feBlend',
  'feColorMatrix',
  'feComponentTransfer',
  'feComposite',
  'feConvolveMatrix',
  'feDiffuseLighting',
  'feDisplacementMap',
  'feDistantLight',
  'feDropShadow',
  'feFlood',
  'feFuncA',
  'feFuncB',
  'feFuncG',
  'feFuncR',
  'feGaussianBlur',
  'feImage',
  'feMerge',
  'feMergeNode',
  'feMorphology',
  'feOffset',
  'fePointLight',
  'feSpecularLighting',
  'feSpotLight',
  'feTile',
  'feTurbulence',
  'filter',
  'font',
  'font-face',
  'font-face-format',
  'font-face-name',
  'font-face-src',
  'font-face-uri',
  'foreignObject',
  'g',
  'glyph',
  'glyphRef',
  'hatch',
  'hatchpath',
  'hkern',
  'image',
  'line',
  'linearGradient',
  'marker',
  'mask',
  'mesh',
  'meshgradient',
  'meshpatch',
  'meshrow',
  'metadata',
  'missing-glyph',
  'mpath',
  'path',
  'pattern',
  'polygon',
  'polyline',
  'radialGradient',
  'rect',
  'set',
  'solidcolor',
  'stop',
  'svg',
  'switch',
  'symbol',
  'text',
  'textPath',
  'tref',
  'tspan',
  'unknown',
  'use',
  'view',
  'vkern',
])

const mathmlElements = new Set([
  'annotation',
  'annotation-xml',
  'maction',
  'math',
  'merror',
  'mfrac',
  'mi',
  'mmultiscripts',
  'mn',
  'mo',
  'mover',
  'mpadded',
  'mphantom',
  'mprescripts',
  'mroot',
  'mrow',
  'ms',
  'mspace',
  'msqrt',
  'mstyle',
  'msub',
  'msubsup',
  'msup',
  'mtable',
  'mtd',
  'mtext',
  'mtr',
  'munder',
  'munderover',
  'semantics',
])

export function resolveElementNamespace(
  element: SvelteTemplateElement,
  parentNamespace: ElementNamespace,
): ElementNamespace {
  if (element.type !== 'RegularElement') {
    return 'unknown'
  }

  if (element.name === 'svg') {
    return 'svg'
  }

  if (element.name === 'math') {
    return 'mathml'
  }

  if (svgElements.has(element.name)) {
    return parentNamespace === 'mathml' ? 'unknown' : 'svg'
  }

  if (mathmlElements.has(element.name)) {
    return parentNamespace === 'svg' ? 'unknown' : 'mathml'
  }

  if (parentNamespace === 'html') {
    return 'html'
  }

  if (parentNamespace === 'svg' && (element.name === 'a' || element.name === 'title')) {
    return 'svg'
  }

  return 'unknown'
}

export function resolveChildNamespace(
  element: SvelteTemplateElement,
  namespace: ElementNamespace,
): ElementNamespace {
  if (element.type !== 'RegularElement') {
    return 'unknown'
  }

  if (namespace === 'svg' && element.name === 'foreignObject') {
    return 'html'
  }

  if (namespace === 'mathml' && element.name === 'annotation-xml') {
    return 'unknown'
  }

  return namespace
}

export function resolveClassAttributeContext(namespace: ElementNamespace): ClassAttributeContext {
  switch (namespace) {
    case 'html':
      return 'html'
    case 'svg':
    case 'mathml':
      return 'foreign'
    case 'unknown':
      return 'unknown'
  }
}
