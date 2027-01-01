import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ClassAttributeContext } from './class-attribute-kind.js'
import { analyzeOrderedClassAttributes } from './class-attribute-order.js'
import { applyClassDirectiveEvidence } from './class-directive-evidence.js'
import type { SvelteSource } from './source.js'
import type { SvelteTemplateElement } from './template.js'

export function analyzeElementClassEvidence(
  element: SvelteTemplateElement,
  source: SvelteSource,
  mayHaveScopeHash = false,
  context: ClassAttributeContext = 'unknown',
): MarkupClassEvidence {
  const attributes = analyzeOrderedClassAttributes(element, source, mayHaveScopeHash, context)

  const evidence = applyClassDirectiveEvidence(element, attributes.evidence)

  if (attributes.competingProperties === 'absent') {
    return evidence
  }

  return createClassEvidence(
    [],
    [
      ...attributes.evidence.established,
      ...attributes.evidence.possible,
      ...evidence.established,
      ...evidence.possible,
    ],
    false,
  )
}
