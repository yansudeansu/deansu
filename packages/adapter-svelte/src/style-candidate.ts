export interface SvelteStyleCandidate {
  readonly start: number
  readonly end: number
  readonly contentStart: number
  readonly contentEnd: number
}

function findOpeningTagEnd(content: string, start: number): number | undefined {
  let quote: string | undefined

  for (let offset = start; offset < content.length; offset += 1) {
    const character = content[offset]

    if (quote !== undefined) {
      if (character === quote) {
        quote = undefined
      }

      continue
    }

    if (character === '"' || character === "'") {
      quote = character
    } else if (character === '>') {
      return offset + 1
    } else if (character === '<' || character === '{') {
      return undefined
    }
  }

  return undefined
}

export function findStyleCandidates(content: string): readonly SvelteStyleCandidate[] {
  const candidates: SvelteStyleCandidate[] = []

  for (const match of content.matchAll(/<style(?=[\s>])/g)) {
    const start = match.index
    const contentStart = findOpeningTagEnd(content, start + match[0].length)

    if (contentStart === undefined || content[contentStart - 2] === '/') {
      continue
    }

    const closingTag = /<\/style\s*>/g
    closingTag.lastIndex = contentStart

    const closingMatch = closingTag.exec(content)

    if (!closingMatch) {
      continue
    }

    candidates.push({
      start,
      end: closingMatch.index + closingMatch[0].length,
      contentStart,
      contentEnd: closingMatch.index,
    })
  }

  return candidates
}

export function maskStyleCandidate(content: string, candidate: SvelteStyleCandidate): string {
  const masked = content
    .slice(candidate.contentStart, candidate.contentEnd)
    .replace(/[^\r\n]/g, ' ')

  return content.slice(0, candidate.contentStart) + masked + content.slice(candidate.contentEnd)
}
