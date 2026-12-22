import type {
  AnalysisDiagnostic,
  AnalysisEvidence,
  AnalysisStatus,
  ClassDefinition,
  ClassReference,
  ClassReferenceRelationship,
  CustomPropertyFindings,
  DiagnosticSeverity,
  EmbeddedStyleBlock,
  LanguageId,
  PotentialStyleConflict,
  StyleRule,
} from '@deansu/contracts'
import type { CustomPropertyDependencyAnalysis, DocumentAnalysisAdapter } from '@deansu/core'

export interface ProjectDocumentAnalysis {
  readonly uri: string
  readonly languageId: LanguageId
  readonly adapterId: string | null
  readonly kind: DocumentAnalysisAdapter['kind'] | null
  readonly status: AnalysisStatus
}

export interface ProjectAnalysisDiagnostic extends AnalysisDiagnostic {
  readonly uri: string
}

export interface ProjectClassFindings {
  readonly definitions: readonly ClassDefinition[]
  readonly references: readonly ClassReference[]
  readonly relationships: readonly ClassReferenceRelationship[]
}

export interface ProjectCustomPropertyFindings
  extends CustomPropertyFindings, CustomPropertyDependencyAnalysis {}

export interface ProjectAnalysisFindings {
  readonly styleRules: readonly StyleRule[]
  readonly embeddedStyleBlocks: readonly EmbeddedStyleBlock[]
  readonly classes: ProjectClassFindings
  readonly customProperties: ProjectCustomPropertyFindings
  readonly potentialStyleConflicts: readonly PotentialStyleConflict[]
}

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
  readonly schemaVersion: 1
  readonly rootUri: string
  readonly status: AnalysisStatus
  readonly documents: readonly ProjectDocumentAnalysis[]
  readonly diagnostics: readonly ProjectAnalysisDiagnostic[]
  readonly findings: ProjectAnalysisFindings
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
