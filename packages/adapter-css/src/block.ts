import type { Atrule, Block, Declaration, Rule } from 'css-tree'

export type CssBlockItem =
  | { readonly kind: 'declarations'; readonly declarations: readonly Declaration[] }
  | { readonly kind: 'rule'; readonly node: Rule }
  | { readonly kind: 'at-rule'; readonly node: Atrule }

export function collectBlockItems(block: Block): readonly CssBlockItem[] {
  const items: CssBlockItem[] = []
  let declarations: Declaration[] = []

  function flushDeclarations(): void {
    if (declarations.length > 0) {
      items.push({ kind: 'declarations', declarations })
      declarations = []
    }
  }

  for (const node of block.children.toArray()) {
    switch (node.type) {
      case 'Declaration':
        declarations.push(node)
        break
      case 'Rule':
        flushDeclarations()
        items.push({ kind: 'rule', node })
        break
      case 'Atrule':
        flushDeclarations()
        items.push({ kind: 'at-rule', node })
        break
    }
  }

  flushDeclarations()

  return items
}
