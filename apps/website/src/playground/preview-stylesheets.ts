import type { ResolvedStylesheet } from '@deansu/core'

import { resolvePlaygroundStylesheets } from './stylesheets.js'
import type { PlaygroundWorkspace } from './workspace.js'

/**
 * Expands local imports into independent stylesheet contents.
 *
 * Keeping segments separate isolates malformed CSS and preserves
 * leading statements (such as layer declarations) before imports.
 */
export function createPreviewStylesheets(workspace: PlaygroundWorkspace): readonly string[] {
  const resolution = resolvePlaygroundStylesheets(workspace)

  const files = new Map(workspace.files.map((file) => [file.uri, file.content]))

  const imports = new Map(resolution.documents.map((document) => [document.uri, document.imports]))

  const stylesheets: string[] = []

  function visit(stylesheet: ResolvedStylesheet): void {
    const content = files.get(stylesheet.uri) ?? ''
    const rules = imports.get(stylesheet.uri) ?? []

    const resolved = new Map(
      stylesheet.imports.map(({ rule, stylesheet: child }) => [
        rule.location.range.start.offset,
        child,
      ]),
    )

    let offset = 0
    let css = ''

    for (const rule of rules) {
      const { start, end } = rule.location.range

      css += content.slice(offset, start.offset)
      offset = end.offset

      const child = resolved.get(start.offset)

      if (child) {
        if (css.trim()) {
          stylesheets.push(css)
        }

        css = ''
        visit(child)
      } else {
        css += '\n'
      }
    }

    css += content.slice(offset)

    if (rules.length === 0 || css.trim()) {
      stylesheets.push(css)
    }
  }

  if (resolution.entry) {
    visit(resolution.entry)
  }

  return stylesheets
}
