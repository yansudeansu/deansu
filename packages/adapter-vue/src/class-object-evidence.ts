import type { ObjectExpression } from '@babel/types'
import { createClassEvidence, mergeAlternativeClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { normalizeClassObjectKeys } from './class-normalization.js'
import { evaluateExpressionTruthiness } from './expression-truthiness.js'
import { collectObjectProperties } from './object-properties.js'

const maxAlternatives = 32

export function analyzeClassObjectEvidence(node: ObjectExpression): MarkupClassEvidence {
  const object = collectObjectProperties(node)
  const required: string[] = []
  const optional: string[] = []
  let alternatives: string[][] | undefined = object.complete ? [[]] : undefined

  for (const property of object.properties) {
    const truthiness = property.uncertain
      ? 'unknown'
      : property.value.type === 'ObjectMethod' && property.value.kind === 'method'
        ? 'truthy'
        : evaluateExpressionTruthiness(property.value)

    if (truthiness === 'falsy') {
      continue
    }

    if (truthiness === 'truthy') {
      required.push(property.name)

      if (alternatives) {
        for (const alternative of alternatives) {
          alternative.push(property.name)
        }
      }

      continue
    }

    optional.push(property.name)

    if (alternatives) {
      alternatives =
        alternatives.length * 2 <= maxAlternatives
          ? alternatives.flatMap((alternative) => [alternative, [...alternative, property.name]])
          : undefined
    }
  }

  if (alternatives) {
    return mergeAlternativeClassEvidence(
      alternatives.map((keys) => createClassEvidence([normalizeClassObjectKeys(keys)], [], true)),
    )
  }

  const established: string[] = []
  const possible: string[] = []
  let complete = object.complete

  for (const name of required) {
    const raw = createClassEvidence([name], [], true)
    const trimmed = createClassEvidence([name.trim(), name.trimStart(), name.trimEnd()], [], true)

    if (name === name.trim()) {
      established.push(...raw.established)
    } else {
      possible.push(...raw.established, ...trimmed.established)
      complete = false
    }
  }

  for (const name of optional) {
    const raw = createClassEvidence([name], [], true)
    const trimmed = createClassEvidence([name.trim(), name.trimStart(), name.trimEnd()], [], true)

    possible.push(...raw.established, ...trimmed.established)

    if (name !== name.trim()) {
      complete = false
    }
  }

  return createClassEvidence(established, possible, complete)
}
