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
  const elements: SvelteTemplateElement[] = []

  function visitFragment(fragment: AST.Fragment | null | undefined): void {
    if (!fragment) {
      return
    }

    for (const node of fragment.nodes) {
      if (isTemplateElement(node)) {
        elements.push(node)
        continue
      }

      switch (node.type) {
        case 'IfBlock':
          visitFragment(node.consequent)
          visitFragment(node.alternate)
          break
        case 'EachBlock':
          visitFragment(node.body)
          visitFragment(node.fallback)
          break
        case 'AwaitBlock':
          visitFragment(node.pending)
          visitFragment(node.then)
          visitFragment(node.catch)
          break
        case 'KeyBlock':
          visitFragment(node.fragment)
          break
        case 'SnippetBlock':
          visitFragment(node.body)
          break
      }
    }
  }

  visitFragment(fragment)

  return elements
}
