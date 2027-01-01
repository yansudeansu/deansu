import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'

export type ClassContribution =
  | {
      readonly kind: 'enable' | 'disable' | 'uncertain'
      readonly names: readonly string[]
    }
  | {
      readonly kind: 'unknown'
    }
  | {
      readonly kind: 'unknown-addition'
    }

const nonCssWhitespace = /[\v\u00a0\ufeff]/u

function hasRemovalSensitiveMembership(token: string, name: string): boolean {
  return nonCssWhitespace.test(token) && token.split(nonCssWhitespace).includes(name)
}

export function applyClassContributions(
  initial: MarkupClassEvidence,
  contributions: readonly ClassContribution[],
): MarkupClassEvidence {
  const established = new Set(initial.established)
  const possible = new Set(initial.possible)
  let complete = initial.complete

  for (const contribution of contributions) {
    if (contribution.kind === 'unknown-addition') {
      complete = false
      continue
    }

    if (contribution.kind === 'unknown') {
      for (const name of established) {
        possible.add(name)
      }

      established.clear()
      complete = false
      continue
    }

    const names = createClassEvidence(contribution.names, [], true).established

    for (const name of names) {
      if (contribution.kind !== 'enable') {
        for (const token of established) {
          if (hasRemovalSensitiveMembership(token, name)) {
            established.delete(token)
            possible.add(token)
            complete = false
          }
        }

        for (const token of possible) {
          if (hasRemovalSensitiveMembership(token, name)) {
            complete = false
          }
        }
      }

      switch (contribution.kind) {
        case 'enable':
          established.add(name)
          possible.delete(name)
          break

        case 'disable':
          established.delete(name)
          possible.delete(name)
          break

        case 'uncertain':
          established.delete(name)
          possible.add(name)
          break
      }
    }
  }

  return createClassEvidence([...established], [...possible], complete)
}
