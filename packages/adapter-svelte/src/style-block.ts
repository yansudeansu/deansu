import type { EmbeddedStyleBlock } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import type { SvelteSource } from './source.js'

function resolveStyleLanguage(css: NonNullable<AST.Root['css']>): string {
  const attribute = css.attributes.find((attribute: AST.Attribute) => attribute.name === 'lang')

  if (!attribute || !Array.isArray(attribute.value)) {
    return 'css'
  }

  const value = attribute.value
    .filter((node: AST.Text | AST.ExpressionTag) => node.type === 'Text')
    .map((node: AST.Text) => node.data)
    .join('')

  return value.toLowerCase() || 'css'
}

export function discoverStyles(
  root: AST.Root,
  source: SvelteSource,
): readonly EmbeddedStyleBlock[] {
  const css = root.css

  if (!css) {
    return []
  }

  return [
    {
      languageId: resolveStyleLanguage(css),
      location: source.location(css.content.start, css.content.end),
      component: source.component,
      scopes: [
        {
          kind: 'component',
          owner: source.component,
        },
      ],
    },
  ]
}
