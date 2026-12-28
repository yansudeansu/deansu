import type { SourceDocumentProvenance } from '@deansu/contracts'
import type {
  AnalysisDiagnostic,
  AnalysisEvidence,
  AnalysisStatus,
  DiagnosticSeverity,
  LanguageId,
  ExternalTemplateReference,
} from '@deansu/contracts'
import type {
  AnalysisClassFindings,
  AnalysisCustomPropertyFindings,
  AnalysisFindings,
  DocumentAnalysisAdapter,
  ComponentStyleBoundaryAnalysis,
  ProjectResourceRelationship,
} from '@deansu/core'

export interface ProjectStandaloneAnalysis {
  readonly adapterId: string
  readonly kind: DocumentAnalysisAdapter['kind']
  readonly status: AnalysisStatus
  readonly effective: boolean
}

export interface ProjectContextualTemplateAnalysis {
  readonly adapterId: string | null
  readonly importerUri: string
  readonly reference: ExternalTemplateReference
  readonly status: AnalysisStatus
}

export interface ProjectDocumentAnalysis {
  readonly provenance?: SourceDocumentProvenance
  readonly uri: string
  readonly languageId: LanguageId
  readonly status: AnalysisStatus
  readonly standalone: ProjectStandaloneAnalysis | null
  readonly contextualTemplates: readonly ProjectContextualTemplateAnalysis[]
}

export interface ProjectAnalysisDiagnostic extends AnalysisDiagnostic {
  readonly uri: string
}

export type ProjectClassFindings = AnalysisClassFindings
export type ProjectCustomPropertyFindings = AnalysisCustomPropertyFindings
export type ProjectAnalysisFindings = AnalysisFindings

type CountSummary<Key extends string> = Readonly<Record<Key, number>> & {
  readonly total: number
}

export interface ProjectAnalysisSummary {
  readonly documents: CountSummary<AnalysisStatus>
  readonly diagnostics: CountSummary<DiagnosticSeverity>
  readonly styleRules: number
  readonly embeddedStyleBlocks: number
  readonly classes: {
    readonly definitions: number
    readonly references: number
    readonly relationships: CountSummary<AnalysisEvidence['kind']>
  }
  readonly customProperties: {
    readonly definitions: number
    readonly references: number
    readonly dependencies: number
    readonly potentiallyUnresolvedReferences: number
    readonly potentialCycles: number
  }
  readonly potentialStyleConflicts: number
}

export interface ProjectAnalysisResult {
  readonly schemaVersion: 2
  readonly rootUri: string
  readonly status: AnalysisStatus
  readonly documents: readonly ProjectDocumentAnalysis[]
  readonly diagnostics: readonly ProjectAnalysisDiagnostic[]
  readonly findings: ProjectAnalysisFindings
  readonly contextualFindings: ProjectAnalysisFindings
  readonly componentStyleBoundaries: readonly ComponentStyleBoundaryAnalysis[]
  readonly resourceRelationships: readonly ProjectResourceRelationship[]
  readonly summary: ProjectAnalysisSummary
}

export function summarizeProjectAnalysis(
  documents: readonly ProjectDocumentAnalysis[],
  diagnostics: readonly ProjectAnalysisDiagnostic[],
  findings: ProjectAnalysisFindings,
): ProjectAnalysisSummary {
  const { classes, customProperties } = findings

  const countDocuments = (status: AnalysisStatus) =>
    documents.filter((document) => document.status === status).length

  const countDiagnostics = (severity: DiagnosticSeverity) =>
    diagnostics.filter((diagnostic) => diagnostic.severity === severity).length

  const countRelationships = (kind: AnalysisEvidence['kind']) =>
    classes.relationships.filter(({ evidence }) => evidence.kind === kind).length

  return {
    documents: {
      total: documents.length,
      complete: countDocuments('complete'),
      partial: countDocuments('partial'),
      failed: countDocuments('failed'),
    },
    diagnostics: {
      total: diagnostics.length,
      error: countDiagnostics('error'),
      warning: countDiagnostics('warning'),
      info: countDiagnostics('info'),
      hint: countDiagnostics('hint'),
    },
    styleRules: findings.styleRules.length,
    embeddedStyleBlocks: findings.embeddedStyleBlocks.length,
    classes: {
      definitions: classes.definitions.length,
      references: classes.references.length,
      relationships: {
        total: classes.relationships.length,
        source: countRelationships('source'),
        inferred: countRelationships('inferred'),
        runtime: countRelationships('runtime'),
      },
    },
    customProperties: {
      definitions: customProperties.definitions.length,
      references: customProperties.references.length,
      dependencies: customProperties.dependencies.length,
      potentiallyUnresolvedReferences: customProperties.potentiallyUnresolvedReferences.length,
      potentialCycles: customProperties.potentialCycles.length,
    },
    potentialStyleConflicts: findings.potentialStyleConflicts.length,
  }
}
