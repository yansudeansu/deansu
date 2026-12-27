import type { Node } from '@babel/types'
import type { AnalysisDiagnostic, ExternalStyleReference, SourceLocation } from '@deansu/contracts'
import type { resolveExternalStyleSource } from './external-style-source.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'
import { extractStaticString } from './static-string.js'
import { identifyStylesheetLanguage } from './stylesheet-language.js'

interface ExternalStylesResult {
  readonly externalStyleReferences: readonly ExternalStyleReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractExternalStyles(
  resolution: ReturnType<typeof resolveExternalStyleSource>,
  source: AngularSource,
  component: SourceLocation,
): ExternalStylesResult {
  const externalStyleReferences: ExternalStyleReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  if (resolution.status !== 'single' && resolution.status !== 'multiple') {
    return { externalStyleReferences, diagnostics }
  }

  const { property } = resolution
  const { value } = property

  const propertyLocation = getNodeLocation(property, source)
  const fallbackLocation = getNodeLocation(value, source) ?? propertyLocation ?? component

  function extractEntry(entry: Node, referenceLocation?: SourceLocation): void {
    const specifier = extractStaticString(entry, source)

    if (!specifier) {
      diagnostics.push({
        code: 'angular-unsupported-external-style',
        severity: 'warning',
        message:
          'Angular external stylesheet specifier cannot be resolved as a static string with reliable source locations.',
        source: 'angular',
        location: getNodeLocation(entry, source) ?? fallbackLocation,
      })

      return
    }

    if (!specifier.value.trim()) {
      diagnostics.push({
        code: 'angular-empty-external-style-specifier',
        severity: 'warning',
        message: 'Angular external stylesheet specifier must not be empty or whitespace-only.',
        source: 'angular',
        location: specifier.location,
      })

      return
    }

    const languageId = identifyStylesheetLanguage(specifier.value)

    externalStyleReferences.push({
      specifier: specifier.value,
      ...(languageId !== undefined ? { languageId } : {}),
      location: referenceLocation ?? specifier.location,
      specifierLocation: specifier.contentLocation,
      component,
      scopes: [{ kind: 'unknown' }],
    })
  }

  if (resolution.status === 'single') {
    extractEntry(value, propertyLocation)

    return { externalStyleReferences, diagnostics }
  }

  if (value.type !== 'ArrayExpression') {
    diagnostics.push({
      code: 'angular-unsupported-external-style-array',
      severity: 'warning',
      message:
        'Angular component metadata property "styleUrls" must be an authored array literal for static stylesheet extraction.',
      source: 'angular',
      location: fallbackLocation,
    })

    return { externalStyleReferences, diagnostics }
  }

  for (const entry of value.elements) {
    if (entry === null) {
      diagnostics.push({
        code: 'angular-missing-external-style-entry',
        severity: 'warning',
        message: 'Angular external stylesheet array contains a missing entry.',
        source: 'angular',
        location: fallbackLocation,
      })

      continue
    }

    extractEntry(entry)
  }

  return { externalStyleReferences, diagnostics }
}
