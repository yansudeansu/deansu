export type { ClassDocumentFindings, NamedClassReference } from './class-findings.js'
export { createClassIndex, type ClassIndex } from './class-index.js'
export { createSourceDocumentIndex, type SourceDocumentIndex } from './source-document-index.js'
export {
  createSourceLocationResolver,
  createSourcePositionResolver,
  offsetToPosition,
} from './source.js'
export { addSpecificities, compareSpecificities, maxSpecificity } from './specificity.js'
