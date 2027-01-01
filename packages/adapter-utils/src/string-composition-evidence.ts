import type { MarkupClassEvidence } from '@deansu/contracts'
import { createClassEvidence } from './class-evidence.js'

export type StringValueFragment =
  { readonly kind: 'known'; readonly value: string } | { readonly kind: 'unknown' }

const classWhitespace = /[\t\n\f\r ]/

export function analyzeStringCompositionEvidence(
  fragments: readonly StringValueFragment[],
): MarkupClassEvidence {
  const established: string[] = []
  const values: string[] = []
  let precededByUnknown = false
  let complete = true

  function flush(followedByUnknown: boolean): void {
    const value = values.join('')
    const tokens = value.split(/[\t\n\f\r ]+/).filter(Boolean)

    for (const [index, token] of tokens.entries()) {
      if (
        (index === 0 && precededByUnknown && !classWhitespace.test(value.charAt(0))) ||
        (index === tokens.length - 1 &&
          followedByUnknown &&
          !classWhitespace.test(value.charAt(value.length - 1)))
      ) {
        continue
      }

      established.push(token)
    }

    values.length = 0
  }

  for (const fragment of fragments) {
    if (fragment.kind === 'unknown') {
      flush(true)
      precededByUnknown = true
      complete = false
      continue
    }

    values.push(fragment.value)
  }

  flush(false)

  return createClassEvidence(established, [], complete)
}
