import { createClassEvidence, mergeAlternativeClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { analyzeAttributeObjectEvidence } from './attribute-object-evidence.js'
import { analyzeClassAttributeEvidence } from './class-attribute-evidence.js'
import { classifyClassAttribute, type ClassAttributeContext } from './class-attribute-kind.js'
import type { SvelteSource } from './source.js'
import type { SvelteTemplateElement } from './template.js'

type PropertyPresence = 'absent' | 'present' | 'unknown'

export interface OrderedClassAttributeEvidence {
  readonly evidence: MarkupClassEvidence
  readonly competingProperties: PropertyPresence
}

export function analyzeOrderedClassAttributes(
  element: SvelteTemplateElement,
  source: SvelteSource,
  mayHaveScopeHash = false,
  context: ClassAttributeContext = 'unknown',
): OrderedClassAttributeEvidence {
  const hasSpread = element.attributes.some((attribute) => attribute.type === 'SpreadAttribute')

  const hasClassDirectives = element.attributes.some(
    (attribute) => attribute.type === 'ClassDirective',
  )

  const normalization =
    hasSpread && (hasClassDirectives || mayHaveScopeHash) ? 'spread-falsy-uncertain' : 'direct'

  let evidence = createClassEvidence([], [], true)
  let competingProperties: PropertyPresence = 'absent'
  let hasOrdinaryClass = false

  for (const attribute of element.attributes) {
    if (attribute.type === 'Attribute') {
      const kind = classifyClassAttribute(attribute.name, context, hasSpread)

      if (kind === 'class' || kind === 'coerced-class') {
        const nextEvidence =
          attribute.value === true
            ? hasSpread
              ? createClassEvidence(['true'], [], true)
              : createClassEvidence([], mayHaveScopeHash ? ['true'] : [], true)
            : analyzeClassAttributeEvidence(
                attribute,
                source,
                normalization,
                kind === 'coerced-class' ? 'coerced' : 'normalized',
              )

        if (!hasSpread && hasOrdinaryClass) {
          evidence = mergeAlternativeClassEvidence([evidence, nextEvidence])
          competingProperties = 'present'
        } else {
          evidence = nextEvidence
        }

        hasOrdinaryClass = true
        continue
      }

      if (kind === 'competing') {
        competingProperties = 'present'
      }

      continue
    }

    if (attribute.type !== 'SpreadAttribute') {
      continue
    }

    const result = analyzeAttributeObjectEvidence(attribute.expression, source, normalization)

    if (result.presence === 'present') {
      evidence = result.evidence
    } else if (result.presence === 'unknown') {
      evidence = mergeAlternativeClassEvidence([evidence, result.evidence])
    }

    if (result.competingProperties === 'present') {
      competingProperties = 'present'
    } else if (result.competingProperties === 'unknown' && competingProperties === 'absent') {
      competingProperties = 'unknown'
    }
  }

  return { evidence, competingProperties }
}
