import { HtmlParser, parseTemplate } from '@angular/compiler'
import type { ParsedTemplate, ParseError, ParseTreeResult } from '@angular/compiler'
import type { AnalysisDiagnostic } from '@deansu/contracts'
import { createTemplateParseFailure, normalizeTemplateDiagnostics } from './template-diagnostic.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularTemplateParseResult {
  readonly authored?: ParseTreeResult
  readonly transformed?: ParsedTemplate
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function parseAngularTemplate(source: AngularTemplateSource): AngularTemplateParseResult {
  const { content, uri } = source.document

  let authored: ParseTreeResult | undefined
  let transformed: ParsedTemplate | undefined

  const errors: ParseError[] = []
  const failures: AnalysisDiagnostic[] = []

  try {
    authored = new HtmlParser().parse(content, uri, {
      tokenizeBlocks: true,
      tokenizeLet: true,
      tokenizeExpansionForms: true,
    })

    errors.push(...authored.errors)
  } catch (error) {
    failures.push(createTemplateParseFailure(error, 'authored'))
  }

  try {
    transformed = parseTemplate(content, uri, {
      preserveWhitespaces: true,
      alwaysAttemptHtmlToR3AstConversion: true,
    })

    errors.push(...(transformed.errors ?? []))
  } catch (error) {
    failures.push(createTemplateParseFailure(error, 'transformed'))
  }

  return {
    ...(authored !== undefined ? { authored } : {}),
    ...(transformed !== undefined ? { transformed } : {}),
    diagnostics: [...normalizeTemplateDiagnostics(errors, source), ...failures],
  }
}
