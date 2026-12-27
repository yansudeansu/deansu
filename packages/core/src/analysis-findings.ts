import type {
  ClassDefinition,
  ClassReference,
  ClassReferenceRelationship,
  CustomPropertyFindings,
  EmbeddedStyleBlock,
  PotentialStyleConflict,
  StyleRule,
} from '@deansu/contracts'
import {
  analyzeCustomPropertyDependencies,
  type CustomPropertyDependencyAnalysis,
} from './custom-property-trace.js'
import type { DocumentAnalysisIndex } from './document-analysis-index.js'
import { detectPotentialStyleConflicts } from './style-conflict.js'

export interface AnalysisClassFindings {
  readonly definitions: readonly ClassDefinition[]
  readonly references: readonly ClassReference[]
  readonly relationships: readonly ClassReferenceRelationship[]
}

export interface AnalysisCustomPropertyFindings
  extends CustomPropertyFindings, CustomPropertyDependencyAnalysis {}

export interface AnalysisFindings {
  readonly styleRules: readonly StyleRule[]
  readonly embeddedStyleBlocks: readonly EmbeddedStyleBlock[]
  readonly classes: AnalysisClassFindings
  readonly customProperties: AnalysisCustomPropertyFindings
  readonly potentialStyleConflicts: readonly PotentialStyleConflict[]
}

type AnalysisFindingsSource = Pick<
  DocumentAnalysisIndex,
  'classIndex' | 'customPropertyIndex' | 'list' | 'listStyleRules'
>

/**
 * Collects normalized static analysis findings from a read-only analysis source.
 */
export function collectAnalysisFindings(index: AnalysisFindingsSource): AnalysisFindings {
  const classDocuments = index.classIndex.list()
  const customPropertyDocuments = index.customPropertyIndex.list()
  const classReferences = classDocuments.flatMap(({ classReferences }) => classReferences)
  const styleRules = index.listStyleRules()

  return {
    styleRules,

    embeddedStyleBlocks: index
      .list()
      .flatMap((analysis) =>
        analysis.kind === 'framework' && analysis.result.status !== 'failed'
          ? analysis.result.styleBlocks
          : [],
      ),

    classes: {
      definitions: classDocuments.flatMap(({ classDefinitions }) => classDefinitions),
      references: classReferences,
      relationships: classReferences.flatMap((reference) =>
        index.classIndex.findRelationshipsForReference(reference),
      ),
    },

    customProperties: {
      definitions: customPropertyDocuments.flatMap(({ definitions }) => definitions),
      references: customPropertyDocuments.flatMap(({ references }) => references),
      ...analyzeCustomPropertyDependencies(index.customPropertyIndex),
    },

    potentialStyleConflicts: detectPotentialStyleConflicts(styleRules),
  }
}
