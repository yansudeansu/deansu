import type { SourceLocation } from '@deansu/contracts'

import type { ProjectAnalysisDiagnostic, ProjectAnalysisResult } from './project-analysis-result.js'

function escapeCharacter(character: string): string {
  return `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
}

export function escapeTerminalText(value: string): string {
  return value.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, escapeCharacter)
}

function formatLocation(location: SourceLocation): string {
  const { line, column } = location.range.start

  return `${escapeTerminalText(location.uri)}:${line + 1}:${column + 1}`
}

function formatDiagnostic(diagnostic: ProjectAnalysisDiagnostic): readonly string[] {
  const location = diagnostic.location
    ? formatLocation(diagnostic.location)
    : escapeTerminalText(diagnostic.uri)

  return [
    `  ${diagnostic.severity} [${escapeTerminalText(diagnostic.code)}] ${location}`,
    `    ${escapeTerminalText(diagnostic.message)}`,
    ...(diagnostic.relatedLocations ?? []).map(
      (related) => `    Related: ${formatLocation(related)}`,
    ),
  ]
}

export function formatTextReport(result: ProjectAnalysisResult): string {
  const { summary } = result
  const { documents, diagnostics, classes, customProperties } = summary
  const { relationships } = classes
  const { components } = result.findings
  const classReferences = result.findings.classes.references
  const resources = result.resourceRelationships
  const templates = result.documents.flatMap(({ contextualTemplates }) => contextualTemplates)

  return [
    'Deansu project analysis',
    `Project: ${escapeTerminalText(result.rootUri)}`,
    `Status: ${result.status}`,
    '',
    `Documents: ${documents.total} (${documents.complete} complete, ${documents.partial} partial, ${documents.failed} failed)`,
    `Diagnostics: ${diagnostics.total} (${diagnostics.error} errors, ${diagnostics.warning} warnings, ${diagnostics.info} info, ${diagnostics.hint} hints)`,
    `Style rules: ${summary.styleRules}`,
    `Embedded stylesheet blocks: ${summary.embeddedStyleBlocks}`,
    '',
    'Components:',
    `  Declarations: ${components.declarations.length}`,
    `  References: ${components.references.length}`,
    '',
    'Classes:',
    `  Definitions: ${classes.definitions}`,
    `  References: ${classes.references}`,
    `    Static: ${classReferences.filter(({ kind }) => kind === 'static').length}`,
    `    Possible: ${classReferences.filter(({ kind }) => kind === 'possible').length}`,
    `    Unresolved: ${classReferences.filter(({ kind }) => kind === 'unresolved').length}`,
    `  Relationships: ${relationships.total}`,
    `    Source evidence: ${relationships.source}`,
    `    Inferred evidence: ${relationships.inferred}`,
    `    Runtime evidence: ${relationships.runtime}`,
    '',
    'Resources:',
    `  Relationships: ${resources.length}`,
    `  Resolved: ${resources.filter(({ target }) => target.kind === 'resolved').length}`,
    `  Unresolved: ${resources.filter(({ target }) => target.kind !== 'resolved').length}`,
    `  Contextual template interpretations: ${templates.length}`,
    '',
    'Custom properties:',
    `  Definitions: ${customProperties.definitions}`,
    `  References: ${customProperties.references}`,
    `  Potential dependencies: ${customProperties.dependencies}`,
    `  Potentially unresolved references: ${customProperties.potentiallyUnresolvedReferences}`,
    `  Potential cycles: ${customProperties.potentialCycles}`,
    '',
    `Potential style conflicts (inferred): ${summary.potentialStyleConflicts}`,
    '',
    'Class relationships identify shared names, not confirmed selector matches.',
    'Potential findings do not establish runtime applicability or cascade winners.',
    ...(result.diagnostics.length > 0
      ? ['', 'Diagnostic details:', ...result.diagnostics.flatMap(formatDiagnostic)]
      : []),
  ].join('\n')
}

interface StyleConflictCandidateReference {
  readonly rule: number
  readonly selector: number
  readonly declaration: number
}

type AnalysisFindings = ProjectAnalysisResult['findings']
type StyleConflict = AnalysisFindings['potentialStyleConflicts'][number]

type JsonStyleConflict = Omit<StyleConflict, 'first' | 'second'> & {
  readonly first: StyleConflictCandidateReference
  readonly second: StyleConflictCandidateReference
}

type JsonAnalysisFindings = Omit<AnalysisFindings, 'potentialStyleConflicts'> & {
  readonly potentialStyleConflicts: readonly JsonStyleConflict[]
}

export type JsonProjectAnalysisReport = Omit<
  ProjectAnalysisResult,
  'schemaVersion' | 'findings' | 'contextualFindings'
> & {
  readonly schemaVersion: 3
  readonly findings: JsonAnalysisFindings
  readonly contextualFindings: JsonAnalysisFindings
}

function normalizeFindings(findings: AnalysisFindings): JsonAnalysisFindings {
  const rules = new Map(findings.styleRules.map((rule, index) => [rule, index]))

  function reference(candidate: StyleConflict['first']): StyleConflictCandidateReference {
    const rule = rules.get(candidate.rule)
    const selector = candidate.rule.selectors.indexOf(candidate.selector)
    const declaration = candidate.rule.declarations.indexOf(candidate.declaration)

    if (rule === undefined || selector < 0 || declaration < 0) {
      throw new Error('Style conflict candidate does not reference an existing style rule')
    }

    return { rule, selector, declaration }
  }

  return {
    ...findings,
    potentialStyleConflicts: findings.potentialStyleConflicts.map(
      ({ first, second, ...conflict }) => ({
        first: reference(first),
        second: reference(second),
        ...conflict,
      }),
    ),
  }
}

export function formatJsonReport(result: ProjectAnalysisResult): string {
  const report: JsonProjectAnalysisReport = {
    ...result,
    schemaVersion: 3,
    findings: normalizeFindings(result.findings),
    contextualFindings: normalizeFindings(result.contextualFindings),
  }

  return JSON.stringify(report).replace(
    /[\u007f-\u009f\p{Bidi_Control}\p{Zl}\p{Zp}]/gu,
    escapeCharacter,
  )
}
