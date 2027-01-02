export { mapAttributeValue } from './attribute-value.js'
export { mapJavaScriptString } from './javascript-string.js'
export { createStringMapping } from './string-mapping.js'
export type { MappedString, StringSourceRange } from './string-mapping.js'
export { classifyPrimitiveTruthiness } from './primitive-truthiness.js'
export type { ExpressionTruthiness } from './primitive-truthiness.js'
export { extractClassTokens, extractMappedClassTokens } from './class-token.js'
export type { ClassToken } from './class-token.js'
export { analyzeStringCompositionEvidence } from './string-composition-evidence.js'
export type { StringValueFragment } from './string-composition-evidence.js'
export { analyzeStringComposition } from './string-composition.js'
export type { StringCompositionFinding, StringCompositionFragment } from './string-composition.js'
export { classifyStylesheetImport, discoverStyleImports } from './style-import.js'
export { createClassEvidence, mergeAlternativeClassEvidence } from './class-evidence.js'
export { orderObjectProperties } from './object-property-order.js'
export { createStaticAttributeEvidence } from './attribute-evidence.js'
export { createTemplateAttributeEvidence } from './template-attribute-evidence.js'
export {
  interpretInlineObject,
  normalizeDomStyleProperty,
  type InlineObjectInterpretation,
  type InlineObjectValue,
} from './inline-style-object.js'
export {
  createAttributeInlineStyleContent,
  createJavaScriptInlineStyleContent,
} from './inline-style-content.js'

export {
  createDynamicImportReference,
  createUnresolvedDynamicImport,
  discoverLocalModuleImports,
  isLocalModuleSpecifier,
} from './module-import.js'
