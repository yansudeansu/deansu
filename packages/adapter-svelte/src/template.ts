import type { AST } from 'svelte/compiler'

export type SvelteTemplateElement = Extract<
  AST.SvelteNode,
  { name: string; fragment: AST.Fragment; attributes: unknown[] }
>

export function isTemplateElement(node: AST.SvelteNode): node is SvelteTemplateElement {
  switch (node.type) {
    case 'RegularElement':
    case 'Component':
    case 'SvelteComponent':
    case 'SvelteElement':
    case 'SvelteSelf':
    case 'SvelteFragment':
    case 'SvelteBoundary':
    case 'SvelteHead':
    case 'SvelteBody':
    case 'SvelteDocument':
    case 'SvelteWindow':
    case 'TitleElement':
    case 'SlotElement':
      return true
    default:
      return false
  }
}

export function collectTemplateElements(fragment: AST.Fragment): readonly SvelteTemplateElement[] {
  return collectTemplateElementEvidence(fragment).map(({ element }) => element)
}

export interface SvelteTemplateElementEvidence {
  readonly element: SvelteTemplateElement
  readonly conditional: boolean
  readonly repeated: boolean
  readonly unknown: boolean
}

export function collectTemplateElementEvidence(
  fragment: AST.Fragment,
): readonly SvelteTemplateElementEvidence[] {
  const elements: SvelteTemplateElementEvidence[] = []

  function visit(
    fragment: AST.Fragment | null | undefined,
    conditional: boolean,
    repeated: boolean,
    unknown: boolean,
  ): void {
    if (!fragment) {
      return
    }

    for (const node of fragment.nodes) {
      if (isTemplateElement(node)) {
        elements.push({ element: node, conditional, repeated, unknown })
        continue
      }

      switch (node.type) {
        case 'IfBlock':
          visit(node.consequent, true, repeated, unknown)
          visit(node.alternate, true, repeated, unknown)
          break
        case 'EachBlock':
          visit(node.body, true, true, unknown)
          visit(node.fallback, true, repeated, unknown)
          break
        case 'AwaitBlock':
          visit(node.pending, true, repeated, unknown)
          visit(node.then, true, repeated, unknown)
          visit(node.catch, true, repeated, unknown)
          break
        case 'KeyBlock':
          visit(node.fragment, conditional, repeated, unknown)
          break
        case 'SnippetBlock':
          visit(node.body, conditional, repeated, true)
          break
      }
    }
  }

  visit(fragment, false, false, false)

  return elements
}
