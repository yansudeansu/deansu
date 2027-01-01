import { createAttributeInlineStyleContent } from '@deansu/adapter-utils'
import type { AnalysisDiagnostic, InlineStyleFinding, MarkupElement } from '@deansu/contracts'
import { findAttribute } from './attribute.js'
import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'

export function extractInlineStyles(
  elements: readonly MarkupElement[],
  source: HtmlSourceReader,
): {
  readonly inlineStyles: readonly InlineStyleFinding[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
} {
  const inlineStyles: InlineStyleFinding[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  visitElements(elements, (element) => {
    const attribute = findAttribute(element, 'style')

    if (!attribute) {
      return
    }

    if (!element.location || !attribute.location) {
      diagnostics.push({
        code: 'html-inline-style-location-unavailable',
        severity: 'warning',
        message: 'Unable to locate the original inline style',
        source: 'html',
      })
      return
    }

    const base = {
      location: attribute.location,
      element: element.location,
    }

    if (!attribute.valueLocation) {
      inlineStyles.push({
        ...base,
        entries: attribute.value
          ? [
              {
                kind: 'unresolved',
                expression: attribute.value,
                location: attribute.location,
              },
            ]
          : [],
      })
      return
    }

    const { start, end } = attribute.valueLocation.range
    const { text } = source.read({
      startOffset: start.offset,
      endOffset: end.offset,
    })
    const content = createAttributeInlineStyleContent(
      text,
      attribute.value,
      attribute.valueLocation,
    )

    if (content === undefined) {
      diagnostics.push({
        code: 'html-inline-style-source-mismatch',
        severity: 'warning',
        message: 'Unable to map inline style content to its original source',
        source: 'html',
        location: attribute.valueLocation,
      })
      inlineStyles.push({
        ...base,
        entries: [
          {
            kind: 'unresolved',
            expression: attribute.value,
            location: attribute.valueLocation,
          },
        ],
      })
      return
    }

    inlineStyles.push({
      ...base,
      entries: [],
      content,
    })
  })

  return { inlineStyles, diagnostics }
}
