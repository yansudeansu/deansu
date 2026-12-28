import { parse } from 'svelte/compiler'
import type { AST } from 'svelte/compiler'
import { findStyleCandidates, maskStyleCandidate } from './style-candidate.js'

export function recoverSvelteStylesheet(documentContent: string): AST.Root | undefined {
  const prefix = documentContent.startsWith('\uFEFF') ? '\uFEFF' : ''
  const content = documentContent.slice(prefix.length)

  for (const candidate of findStyleCandidates(content)) {
    if (candidate.contentStart === candidate.contentEnd) {
      continue
    }

    try {
      const root = parse(prefix + maskStyleCandidate(content, candidate), {
        modern: true,
      })
      const css = root.css

      if (
        !css ||
        css.start !== candidate.start ||
        css.end !== candidate.end ||
        css.content.start !== candidate.contentStart ||
        css.content.end !== candidate.contentEnd
      ) {
        continue
      }

      return {
        ...root,
        css: {
          ...css,
          content: {
            ...css.content,
            styles: content.slice(candidate.contentStart, candidate.contentEnd),
          },
        },
      }
    } catch {
      // A candidate is only accepted after successful strict parsing.
    }
  }

  return undefined
}
