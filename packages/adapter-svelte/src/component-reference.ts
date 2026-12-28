import type { ComponentReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAstRange } from './ast-location.js'
import type { SvelteSource } from './source.js'
import { collectTemplateElements } from './template.js'

export function discoverComponentReferences(
  fragment: AST.Fragment,
  source: SvelteSource,
): readonly ComponentReference[] {
  const references: ComponentReference[] = []

  function visitFragment(fragment: AST.Fragment): void {
    for (const element of collectTemplateElements(fragment)) {
      if (element.type === 'Component' || element.type === 'SvelteSelf') {
        const start = element.start + 1
        const end = start + element.name.length

        if (source.read(start, end) === element.name) {
          const nameLocation = source.location(start, end)

          references.push({
            name: element.name,
            location: source.location(element.start, element.end),
            nameLocation,
            component: source.component,
            evidence: {
              kind: 'source',
              reason: 'Authored Svelte reference using a potential component tag',
              locations: [nameLocation],
            },
          })
        }
      } else if (element.type === 'SvelteComponent') {
        const expression = element.expression
        const range = readAstRange(expression)

        if (
          expression.type === 'Identifier' &&
          range &&
          source.read(range.start, range.end) === expression.name
        ) {
          const nameLocation = source.location(range.start, range.end)

          references.push({
            name: expression.name,
            location: source.location(element.start, element.end),
            nameLocation,
            component: source.component,
            evidence: {
              kind: 'source',
              reason: 'Authored Svelte dynamic component identifier',
              locations: [nameLocation],
            },
          })
        }
      }

      visitFragment(element.fragment)
    }
  }

  visitFragment(fragment)

  return references
}
