export type { ClassDocumentFindings, NamedClassReference } from './class-findings.js'
export { createClassIndex, type ClassIndex } from './class-index.js'
export type { CustomPropertyDocumentFindings } from './custom-property-findings.js'
export { createCustomPropertyIndex, type CustomPropertyIndex } from './custom-property-index.js'
export {
  analyzeCustomPropertyDependencies,
  traceCustomPropertyDependencies,
  type CustomPropertyDependencyAnalysis,
  type CustomPropertyDependencyTrace,
  type PotentialCustomPropertyCycle,
} from './custom-property-trace.js'
export { createSourceDocumentIndex, type SourceDocumentIndex } from './source-document-index.js'
export {
  createSourceLocationResolver,
  createSourcePositionResolver,
  offsetToPosition,
} from './source.js'
export { addSpecificities, compareSpecificities, maxSpecificity } from './specificity.js'
export { detectPotentialStyleConflicts } from './style-conflict.js'
