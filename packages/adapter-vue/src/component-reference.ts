import type { ComponentReference, SourceLocation } from '@deansu/contracts'
import { ElementTypes, NodeTypes } from '@vue/compiler-dom'
import type { TemplateChildNode } from '@vue/compiler-dom'
import type { VueSource } from './source.js'

const builtInComponents = new Set([
  'component',
  'transition',
  'transition-group',
  'transitiongroup',
  'keep-alive',
  'keepalive',
  'teleport',
  'suspense',
  'base-transition',
  'basetransition',
])

export function discoverComponentReferences(
  children: readonly TemplateChildNode[],
  source: VueSource,
  component: SourceLocation,
): readonly ComponentReference[] {
  const references: ComponentReference[] = []

  function visit(child: TemplateChildNode): void {
    if (child.type !== NodeTypes.ELEMENT) {
      return
    }

    if (
      child.tagType === ElementTypes.COMPONENT &&
      !builtInComponents.has(child.tag.toLowerCase())
    ) {
      const start = child.loc.start.offset + 1
      const end = start + child.tag.length

      if (source.read(start, end) === child.tag) {
        const nameLocation = source.location(start, end)

        references.push({
          name: child.tag,
          location: source.location(child.loc.start.offset, child.loc.end.offset),
          nameLocation,
          component,
          evidence: {
            kind: 'source',
            reason: 'Authored Vue reference using a potential component tag',
            locations: [nameLocation],
          },
        })
      }
    }

    child.children.forEach(visit)
  }

  children.forEach(visit)

  return references
}
