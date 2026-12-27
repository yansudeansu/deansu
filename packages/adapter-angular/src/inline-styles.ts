import type { Node, ObjectExpression } from '@babel/types'
import type { AnalysisDiagnostic, EmbeddedStyleBlock, SourceLocation } from '@deansu/contracts'
import { createMetadataPropertyDiagnostic } from './metadata-diagnostic.js'
import { resolveMetadataProperty } from './metadata-property.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'
import { extractStaticString } from './static-string.js'

interface InlineStylesResult {
  readonly styleBlocks: readonly EmbeddedStyleBlock[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractInlineStyles(
  metadata: ObjectExpression,
  source: AngularSource,
  component: SourceLocation,
): InlineStylesResult {
  const styleBlocks: EmbeddedStyleBlock[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  const resolution = resolveMetadataProperty(metadata, 'styles')

  if (resolution.status === 'absent') {
    return { styleBlocks, diagnostics }
  }

  if (resolution.status === 'unresolved') {
    diagnostics.push(createMetadataPropertyDiagnostic('styles', resolution, source, component))

    return { styleBlocks, diagnostics }
  }

  const { property } = resolution
  const { value } = property

  const fallbackLocation =
    getNodeLocation(value, source) ?? getNodeLocation(property, source) ?? component

  function extractEntry(entry: Node): void {
    const stylesheet = extractStaticString(entry, source)

    if (!stylesheet) {
      diagnostics.push({
        code: 'angular-unsupported-inline-style',
        severity: 'warning',
        message:
          'Angular inline stylesheet cannot be resolved as a static string with reliable source locations.',
        source: 'angular',
        location: getNodeLocation(entry, source) ?? fallbackLocation,
      })

      return
    }

    styleBlocks.push({
      languageId: 'css',
      location: stylesheet.contentLocation,
      ...(stylesheet.mappedContent !== undefined
        ? { mappedContent: stylesheet.mappedContent }
        : {}),
      component,
      scopes: [{ kind: 'unknown' }],
    })
  }

  if (value.type !== 'ArrayExpression') {
    extractEntry(value)

    return { styleBlocks, diagnostics }
  }

  for (const entry of value.elements) {
    if (entry === null) {
      diagnostics.push({
        code: 'angular-missing-inline-style-entry',
        severity: 'warning',
        message: 'Angular inline stylesheet array contains a missing entry.',
        source: 'angular',
        location: fallbackLocation,
      })

      continue
    }

    extractEntry(entry)
  }

  return { styleBlocks, diagnostics }
}
