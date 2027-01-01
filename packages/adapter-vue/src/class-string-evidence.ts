import type { Node } from '@babel/types'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import { extractComposedClasses } from './class-composition.js'
import { normalizedClassEvidence } from './class-normalization.js'
import { resolveClassStringValue } from './class-string-value.js'
import type { VueExpression } from './expression.js'

export type ClassStringMode = 'normalized' | 'preserved'

export function analyzeClassStringEvidence(
  node: Node,
  expression: VueExpression,
  mode: ClassStringMode = 'normalized',
): MarkupClassEvidence {
  const value = resolveClassStringValue(node)

  if (value !== undefined) {
    return mode === 'normalized'
      ? normalizedClassEvidence(value)
      : createClassEvidence([value], [], true)
  }

  const references = extractComposedClasses(node, expression, 'static')

  if (!references) {
    return createClassEvidence([], [], false)
  }

  const established: string[] = []
  const possible: string[] = []

  for (const reference of references) {
    if (reference.kind === 'unresolved') {
      continue
    }

    const { name } = reference
    const trimmed = name.trim()

    if (mode === 'preserved' || name === trimmed) {
      established.push(name)
    } else {
      possible.push(name, trimmed, name.trimStart(), name.trimEnd())
    }
  }

  return createClassEvidence(established, possible, false)
}
