import { extractMappedClassTokens } from './class-token.js'
import type { MappedString, StringSourceRange } from './string-mapping.js'

export type StringCompositionFragment =
  | {
      readonly kind: 'known'
      readonly mapped: MappedString
      readonly startOffset: number
    }
  | ({
      readonly kind: 'unknown'
    } & StringSourceRange)

export type StringCompositionFinding =
  | ({
      readonly kind: 'known'
      readonly name: string
    } & StringSourceRange)
  | ({
      readonly kind: 'unknown'
    } & StringSourceRange)

export function analyzeStringComposition(
  fragments: readonly StringCompositionFragment[],
  whitespaceMode: 'css' | 'javascript' = 'css',
): readonly StringCompositionFinding[] | undefined {
  const findings: StringCompositionFinding[] = []
  const values: string[] = []
  const ranges: StringSourceRange[] = []
  let precededByUnknown = false

  function flush(followedByUnknown: boolean): boolean {
    const composed = values.join('')
    const value = whitespaceMode === 'javascript' ? composed.replace(/\s/gu, ' ') : composed
    const tokens = extractMappedClassTokens({ value, ranges })

    if (!tokens) {
      return false
    }

    const startsWithWhitespace = /^[\t\n\f\r ]/.test(value)
    const endsWithWhitespace = /[\t\n\f\r ]$/.test(value)

    for (const [index, token] of tokens.entries()) {
      if (
        (index === 0 && precededByUnknown && !startsWithWhitespace) ||
        (index === tokens.length - 1 && followedByUnknown && !endsWithWhitespace)
      ) {
        continue
      }

      findings.push({ kind: 'known', ...token })
    }

    values.length = 0
    ranges.length = 0

    return true
  }

  for (const fragment of fragments) {
    if (fragment.kind === 'unknown') {
      if (!flush(true)) {
        return undefined
      }

      findings.push(fragment)
      precededByUnknown = true
      continue
    }

    if (fragment.mapped.value.length !== fragment.mapped.ranges.length) {
      return undefined
    }

    values.push(fragment.mapped.value)

    for (const range of fragment.mapped.ranges) {
      ranges.push({
        startOffset: fragment.startOffset + range.startOffset,
        endOffset: fragment.startOffset + range.endOffset,
      })
    }
  }

  return flush(false) ? findings : undefined
}
