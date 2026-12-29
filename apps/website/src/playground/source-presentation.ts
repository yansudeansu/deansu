import type { SourceLocation } from '@deansu/contracts'
import type { UiCascadeSource, UiDiagnosticSource } from '@deansu/ui'
import { playgroundRootUri } from './workspace.js'

export function formatPlaygroundPath(uri: string): string {
  return uri.startsWith(playgroundRootUri) ? uri.slice(playgroundRootUri.length) : uri
}

export function presentSourceLocation(location: SourceLocation): UiCascadeSource {
  const { start, end } = location.range

  return {
    documentUri: location.uri,
    label: `${formatPlaygroundPath(location.uri)}:${start.line + 1}:${start.column + 1}`,
    start: start.offset,
    end: end.offset,
  }
}

export function presentSourceDocument(uri: string): UiDiagnosticSource {
  return {
    documentUri: uri,
    label: formatPlaygroundPath(uri),
  }
}
