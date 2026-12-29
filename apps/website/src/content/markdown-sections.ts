import { markdown } from './markdown.js'

export interface MarkdownHtmlSection {
  readonly kind: 'html'
  readonly html: string
}

export interface MarkdownHeadingSection {
  readonly kind: 'heading'
  readonly level: 1 | 2 | 3 | 4 | 5 | 6
  readonly id: string
  readonly text: string
  readonly hasLinks: boolean
  readonly html: string
}

export interface MarkdownDiagramSection {
  readonly kind: 'diagram'
  readonly source: string
  readonly html: string
}

export type MarkdownSection = MarkdownHtmlSection | MarkdownHeadingSection | MarkdownDiagramSection

export function createHeadingId(text: string, usedIds = new Set<string>(), prefix = ''): string {
  const slug =
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, '')
      .replace(/[\s-]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'

  const base = prefix + slug
  let id = base
  let suffix = 2

  while (usedIds.has(id)) {
    id = `${base}-${suffix}`
    suffix += 1
  }

  usedIds.add(id)

  return id
}

export function renderMarkdownSections(
  source: string,
  reservedHeadingIds: readonly string[] = [],
  anchors = true,
  headingIdPrefix = '',
): readonly MarkdownSection[] {
  const environment = {}
  const tokens = markdown.parse(source, environment)
  const sections: MarkdownSection[] = []
  const usedIds = new Set(reservedHeadingIds)
  let start = 0

  function appendHtml(end: number): void {
    if (end > start) {
      sections.push({
        kind: 'html',
        html: markdown.renderer.render(tokens.slice(start, end), markdown.options, environment),
      })
    }
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const opening = tokens[index]
    if (
      opening?.type === 'fence' &&
      opening.level === 0 &&
      opening.info.trim().toLowerCase() === 'mermaid'
    ) {
      appendHtml(index)

      sections.push({
        kind: 'diagram',
        source: opening.content,
        html: markdown.renderer.render([opening], markdown.options, environment),
      })

      start = index + 1
      continue
    }

    if (!anchors) {
      continue
    }

    const inline = tokens[index + 1]
    const closing = tokens[index + 2]

    if (
      opening?.type !== 'heading_open' ||
      opening.level !== 0 ||
      inline?.type !== 'inline' ||
      closing?.type !== 'heading_close'
    ) {
      continue
    }

    const level = Number(opening.tag.slice(1))

    if (level !== 1 && level !== 2 && level !== 3 && level !== 4 && level !== 5 && level !== 6) {
      continue
    }

    const children = inline.children ?? []
    const text = children
      .map((child) => {
        if (child.type === 'softbreak' || child.type === 'hardbreak') {
          return ' '
        }

        return child.content
      })
      .join('')
      .trim()

    appendHtml(index)

    sections.push({
      kind: 'heading',
      level,
      id: createHeadingId(text, usedIds, headingIdPrefix),
      text,
      hasLinks: children.some((child) => child.type === 'link_open'),
      html: markdown.renderer.renderInline(children, markdown.options, environment),
    })

    index += 2
    start = index + 1
  }

  appendHtml(tokens.length)

  return sections
}
