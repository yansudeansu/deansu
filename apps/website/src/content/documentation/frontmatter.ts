import { parse } from 'yaml'

export interface DocumentationMetadata {
  readonly title: string
  readonly label: string
  readonly description: string
  readonly keywords: readonly string[]
}

export interface DocumentationContent extends DocumentationMetadata {
  readonly source: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function readText(value: unknown, field: string, articleName: string): string {
  if (!isNonEmptyString(value)) {
    throw new Error(`Documentation article "${articleName}" requires a non-empty "${field}" field.`)
  }

  return value.trim()
}

export function parseDocumentationContent(
  source: string,
  articleName: string,
): DocumentationContent {
  const [opening, ...lines] = source.split(/\r?\n/)

  if (opening !== '---') {
    throw new Error(`Documentation article "${articleName}" is missing frontmatter.`)
  }

  const closingIndex = lines.indexOf('---')

  if (closingIndex === -1) {
    throw new Error(`Documentation article "${articleName}" has unclosed frontmatter.`)
  }

  const frontmatter = lines.slice(0, closingIndex).join('\n')

  let metadata: unknown

  try {
    metadata = parse(frontmatter, { maxAliasCount: 0 })
  } catch (error) {
    throw new Error(`Documentation article "${articleName}" has invalid YAML frontmatter.`, {
      cause: error,
    })
  }

  if (!isRecord(metadata)) {
    throw new Error(`Documentation article "${articleName}" requires a metadata object.`)
  }

  const title = readText(metadata.title, 'title', articleName)
  const label =
    metadata.label === undefined ? title : readText(metadata.label, 'label', articleName)
  const description = readText(metadata.description, 'description', articleName)
  const keywords = metadata.keywords

  if (!Array.isArray(keywords) || keywords.length === 0 || !keywords.every(isNonEmptyString)) {
    throw new Error(
      `Documentation article "${articleName}" requires a non-empty array of keywords.`,
    )
  }

  return {
    title,
    label,
    description,
    keywords: keywords.map((keyword) => keyword.trim()),
    source: lines.slice(closingIndex + 1).join('\n'),
  }
}
