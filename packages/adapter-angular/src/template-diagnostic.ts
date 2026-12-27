import { ParseErrorLevel } from '@angular/compiler'
import type { ParseError } from '@angular/compiler'
import type { AnalysisDiagnostic } from '@deansu/contracts'
import type { AngularTemplateSource } from './template-source-mapping.js'

export function createTemplateDiagnostic(
  error: ParseError,
  source: AngularTemplateSource,
): AnalysisDiagnostic {
  const warning = error.level === ParseErrorLevel.WARNING

  const diagnostic: AnalysisDiagnostic = {
    code: warning ? 'angular-template-parse-warning' : 'angular-template-parse-error',
    severity: warning ? 'warning' : 'error',
    message: error.msg,
    source: 'angular',
  }

  const start = error.span.start.offset
  const end = error.span.end.offset

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < start ||
    end > source.document.content.length
  ) {
    return diagnostic
  }

  return {
    ...diagnostic,
    location: source.location(start, end),
  }
}

export function createTemplateParseFailure(
  error: unknown,
  parser: 'authored' | 'transformed',
): AnalysisDiagnostic {
  const message = error instanceof Error ? error.message : String(error)

  return {
    code: 'angular-template-parse-failed',
    severity: 'error',
    message: `Angular ${parser} template parsing failed: ${message}`,
    source: 'angular',
  }
}

export function normalizeTemplateDiagnostics(
  errors: readonly ParseError[],
  source: AngularTemplateSource,
): readonly AnalysisDiagnostic[] {
  const diagnostics: AnalysisDiagnostic[] = []
  const seen = new Set<string>()

  for (const error of errors) {
    const key = JSON.stringify([
      error.level,
      error.msg,
      error.span.start.offset,
      error.span.end.offset,
    ])

    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    diagnostics.push(createTemplateDiagnostic(error, source))
  }

  return diagnostics
}
