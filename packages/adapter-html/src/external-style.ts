import type {
  AnalysisDiagnostic,
  ExternalStyleReference,
  MarkupAttribute,
  MarkupElement,
  ResourceResolutionLimitation,
  SourceLocation,
} from '@deansu/contracts'
import { mapAttributeValue } from '@deansu/adapter-utils'
import { findAttribute } from './attribute.js'
import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'
import { extractStylesheetApplicability } from './stylesheet-applicability.js'
import { extractStylesheetResolutionLimitation } from './stylesheet-resolution.js'

interface ExternalStyleReferenceResult {
  readonly externalStyleReferences: readonly ExternalStyleReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function verifyAttributeSource(
  attribute: MarkupAttribute,
  fallbackLocation: SourceLocation,
  source: HtmlSourceReader,
  diagnostics: AnalysisDiagnostic[],
): boolean {
  if (!attribute.valueLocation) {
    diagnostics.push({
      code: 'html-stylesheet-location-unavailable',
      severity: 'warning',
      message: `Unable to locate the original stylesheet ${attribute.name} attribute value`,
      source: 'html',
      location: attribute.location ?? fallbackLocation,
    })

    return false
  }

  const { start, end } = attribute.valueLocation.range
  const { text } = source.read({
    startOffset: start.offset,
    endOffset: end.offset,
  })

  if (mapAttributeValue(text).value !== attribute.value) {
    diagnostics.push({
      code: 'html-stylesheet-source-mismatch',
      severity: 'warning',
      message: `Unable to map the normalized stylesheet ${attribute.name} value to its original source`,
      source: 'html',
      location: attribute.valueLocation,
    })

    return false
  }

  return true
}

export function extractExternalStyleReferences(
  elements: readonly MarkupElement[],
  source: HtmlSourceReader,
  documentResolutionLimitation?: ResourceResolutionLimitation,
): ExternalStyleReferenceResult {
  const references: ExternalStyleReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  visitElements(elements, (element, templates) => {
    if (
      element.tagName !== 'link' ||
      element.namespace !== 'http://www.w3.org/1999/xhtml' ||
      element.origin !== 'authored'
    ) {
      return
    }

    const rel = findAttribute(element, 'rel')
    const tokens = rel?.value.toLowerCase().split(/[\t\n\f\r ]+/)

    if (!rel || !tokens?.includes('stylesheet')) {
      return
    }

    if (!verifyAttributeSource(rel, element.location, source, diagnostics)) {
      return
    }

    const href = findAttribute(element, 'href')

    if (!href) {
      diagnostics.push({
        code: 'html-stylesheet-href-missing',
        severity: 'warning',
        message: 'The authored stylesheet link has no href attribute',
        source: 'html',
        location: element.location,
      })

      return
    }

    if (
      !verifyAttributeSource(href, element.location, source, diagnostics) ||
      !href.valueLocation
    ) {
      return
    }

    const resolutionLimitation =
      extractStylesheetResolutionLimitation(element, href.value, href.valueLocation) ??
      documentResolutionLimitation

    references.push({
      applicability: extractStylesheetApplicability(element, templates),
      ...(resolutionLimitation ? { resolutionLimitation } : {}),
      resolutionMode: 'relative-url',
      specifier: href.value,
      languageId: 'css',
      location: element.location,
      specifierLocation: href.valueLocation,
      scopes: [],
    })
  })

  return {
    externalStyleReferences: references.sort(
      (left, right) => left.location.range.start.offset - right.location.range.start.offset,
    ),
    diagnostics,
  }
}
