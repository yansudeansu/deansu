import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ElementNode } from '@vue/compiler-dom'
import { combineClassContributions, invalidateClassContribution } from './class-contribution.js'
import { analyzeClassPropertyEvidence } from './class-property-evidence.js'
import { collectClassPropertyWrites, isClassPropertyName } from './class-property-writes.js'
import type { ClassStringMode } from './class-string-evidence.js'
import type { VueSource } from './source.js'

export interface ClassPropertyGroupEvidence {
  readonly evidence: MarkupClassEvidence
  readonly competingProperties: boolean
}

export function analyzeClassPropertyGroupEvidence(
  properties: readonly ElementNode['props'][number][],
  source: VueSource,
  mode: ClassStringMode,
): ClassPropertyGroupEvidence {
  let evidence = createClassEvidence([], [], true)
  let competingProperties = false

  for (const write of collectClassPropertyWrites(properties)) {
    if (write.kind === 'class') {
      const contributionMode = write.properties.length > 1 ? 'normalized' : mode

      evidence = combineClassContributions(
        write.properties.map((property) =>
          analyzeClassPropertyEvidence(property, source, contributionMode),
        ),
      )
      continue
    }

    if (write.kind === 'competing') {
      competingProperties = true
      continue
    }

    if (write.name === 'class') {
      evidence = analyzeClassPropertyEvidence(write.directive, source, mode)
    } else if (write.name === undefined) {
      evidence = invalidateClassContribution(
        combineClassContributions([
          evidence,
          analyzeClassPropertyEvidence(write.directive, source, mode),
        ]),
      )
      competingProperties = true
    } else if (isClassPropertyName(write.name)) {
      competingProperties = true
    }
  }

  return { evidence, competingProperties }
}
