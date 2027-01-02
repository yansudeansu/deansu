import type {
  AnalysisDiagnostic,
  HtmlScriptReference,
  MarkupElement,
  ResourceResolutionLimitation,
} from '@deansu/contracts'
import { mapAttributeValue } from '@deansu/adapter-utils'
import { findAttribute } from './attribute.js'
import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'

const classicScriptTypes = new Set([
  '',
  'application/ecmascript',
  'application/javascript',
  'application/x-ecmascript',
  'application/x-javascript',
  'text/ecmascript',
  'text/javascript',
  'text/javascript1.0',
  'text/javascript1.1',
  'text/javascript1.2',
  'text/javascript1.3',
  'text/javascript1.4',
  'text/javascript1.5',
  'text/jscript',
  'text/livescript',
  'text/x-ecmascript',
  'text/x-javascript',
])

export function extractHtmlScriptReferences(
  elements: readonly MarkupElement[],
  source: HtmlSourceReader,
  documentResolutionLimitation?: ResourceResolutionLimitation,
): {
  readonly htmlScriptReferences: readonly HtmlScriptReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
} {
  const references: HtmlScriptReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  visitElements(elements, (element, templates) => {
    if (
      element.tagName !== 'script' ||
      element.namespace !== 'http://www.w3.org/1999/xhtml' ||
      element.origin !== 'authored' ||
      templates.length > 0
    ) {
      return
    }

    const type = findAttribute(element, 'type')
    const language = findAttribute(element, 'language')
    const scriptType =
      type?.value.trim().toLowerCase() ??
      (language?.value ? `text/${language.value.toLowerCase()}` : '')

    const kind =
      scriptType === 'module'
        ? 'module'
        : classicScriptTypes.has(scriptType)
          ? 'classic'
          : undefined

    if (kind === undefined) return

    const src = findAttribute(element, 'src')

    if (!src) return

    if (!src.valueLocation) {
      diagnostics.push({
        code: 'html-script-location-unavailable',
        severity: 'warning',
        message: 'Unable to locate the original script src attribute value',
        source: 'html',
        location: src.location ?? element.location,
      })
      return
    }

    const { start, end } = src.valueLocation.range
    const { text } = source.read({
      startOffset: start.offset,
      endOffset: end.offset,
    })

    if (mapAttributeValue(text).value !== src.value) {
      diagnostics.push({
        code: 'html-script-source-mismatch',
        severity: 'warning',
        message: 'Unable to map the normalized script URL to its original source',
        source: 'html',
        location: src.valueLocation,
      })
      return
    }

    const normalized = src.value.trim()

    const unsupportedUrl =
      normalized === '' ||
      normalized.startsWith('/') ||
      /^[a-z][a-z0-9+.-]*:/i.test(normalized) ||
      Array.from(src.value).some((character) => {
        const code = character.charCodeAt(0)

        return code <= 0x1f || code === 0x7f || code === 0x5c || '?#%'.includes(character)
      })

    const resolutionLimitation = unsupportedUrl
      ? {
          reason: 'The script URL is not a supported relative resource reference.',
          location: src.valueLocation,
        }
      : documentResolutionLimitation

    references.push({
      kind,
      specifier: src.value,
      location: element.location,
      specifierLocation: src.valueLocation,
      ...(resolutionLimitation ? { resolutionLimitation } : {}),
    })
  })

  return {
    htmlScriptReferences: references.sort(
      (left, right) => left.location.range.start.offset - right.location.range.start.offset,
    ),
    diagnostics,
  }
}
