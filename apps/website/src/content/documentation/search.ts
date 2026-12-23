import { documentationGroups, getDocumentationHref } from './index.js'

export interface DocumentationSearchResult {
  readonly title: string
  readonly description: string
  readonly group: string
  readonly href: string
}

interface SearchField {
  readonly text: string
  readonly weight: number
}

interface SearchEntry {
  readonly result: DocumentationSearchResult
  readonly fields: readonly SearchField[]
}

const ignoredWords = new Set([
  'a',
  'an',
  'and',
  'are',
  'can',
  'do',
  'does',
  'how',
  'i',
  'in',
  'is',
  'it',
  'my',
  'of',
  'the',
  'to',
  'what',
  'where',
  'which',
  'why',
])

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

function getSearchTerms(query: string): readonly string[] {
  const matches = normalize(query).match(/[\p{L}\p{N}_!.-]+(?:\(\))?/gu) ?? []

  return [
    ...new Set(
      matches
        .map((term) => term.replace(/\.+$/u, ''))
        .filter((term) => /[\p{L}\p{N}]/u.test(term) && !ignoredWords.has(term)),
    ),
  ]
}

const searchIndex: readonly SearchEntry[] = documentationGroups.flatMap((group) =>
  group.articles.map((article) => ({
    result: {
      title: article.title,
      description: article.description,
      group: group.label,
      href: getDocumentationHref(article),
    },
    fields: [
      { text: article.title, weight: 12 },
      { text: article.label, weight: 12 },
      ...article.keywords.map((keyword) => ({
        text: keyword,
        weight: 8,
      })),
      { text: article.description, weight: 5 },
      { text: group.label, weight: 3 },
      { text: article.source, weight: 1 },
    ].map(({ text, weight }) => ({
      text: normalize(text),
      weight,
    })),
  })),
)

function getMatchScore(fields: readonly SearchField[], term: string): number {
  return Math.max(
    0,
    ...fields.filter((field) => field.text.includes(term)).map((field) => field.weight),
  )
}

export function searchDocumentation(query: string): readonly DocumentationSearchResult[] {
  const terms = getSearchTerms(query)

  if (terms.length === 0) {
    return []
  }

  return searchIndex
    .flatMap(({ result, fields }) => {
      const scores = terms.map((term) => getMatchScore(fields, term))

      if (scores.some((score) => score === 0)) {
        return []
      }

      const termScore = scores.reduce((total, score) => total + score, 0)
      const phraseScore = terms.length > 1 ? getMatchScore(fields, terms.join(' ')) * 2 : 0

      return [
        {
          result,
          score: termScore + phraseScore,
        },
      ]
    })
    .sort((first, second) => second.score - first.score)
    .map(({ result }) => result)
}
