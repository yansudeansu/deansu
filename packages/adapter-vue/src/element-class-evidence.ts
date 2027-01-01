import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ElementNode } from '@vue/compiler-dom'
import { analyzeAttributeObjectEvidence } from './attribute-object-evidence.js'
import { combineClassContributions, invalidateClassContribution } from './class-contribution.js'
import { readBindingExpression } from './class-property-evidence.js'
import { analyzeClassPropertyGroupEvidence } from './class-property-group-evidence.js'
import { collectClassPropertyWrites } from './class-property-writes.js'
import { collectPropertyGroups } from './property-groups.js'
import type { VueSource } from './source.js'

export function analyzeElementClassEvidence(
  element: ElementNode,
  source: VueSource,
): MarkupClassEvidence {
  const groups = collectPropertyGroups(element)
  const merging = groups.length > 1
  const contributions: MarkupClassEvidence[] = []
  let competingProperties = false

  for (const group of groups) {
    if (group.kind === 'events') {
      continue
    }

    if (group.kind === 'properties') {
      const hasComputedProperties = collectClassPropertyWrites(group.properties).some(
        (write) => write.kind === 'computed',
      )

      const result = analyzeClassPropertyGroupEvidence(
        group.properties,
        source,
        merging || !hasComputedProperties ? 'normalized' : 'preserved',
      )

      contributions.push(result.evidence)
      competingProperties ||= result.competingProperties
      continue
    }

    const expression = readBindingExpression(group.directive, source)

    if (!expression) {
      contributions.push(createClassEvidence([], [], false))
      competingProperties = true
      continue
    }

    const result = analyzeAttributeObjectEvidence(expression, merging ? 'normalized' : 'preserved')

    contributions.push(result.evidence)
    competingProperties ||= result.competingProperties !== 'absent'
  }

  const evidence = combineClassContributions(contributions)

  return competingProperties ? invalidateClassContribution(evidence) : evidence
}
