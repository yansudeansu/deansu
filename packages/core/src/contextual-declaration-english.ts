import type {
  ExplanationCandidateParameters,
  ExplanationDeclarationParameters,
} from './contextual-explanation-parameters.js'

/**
 * Describes an authored declaration without resolving its value.
 */
export function describeDeclaration(declaration: ExplanationDeclarationParameters): string {
  const { property, value, important } = declaration

  return `"${property}: ${value.trim()}${important ? ' !important' : ''}"`
}

/**
 * Preserves the distinction between inline and stylesheet declarations.
 */
export function describeCandidate(candidate: ExplanationCandidateParameters): string {
  const declaration = describeDeclaration(candidate.declaration)

  return candidate.kind === 'inline'
    ? `the inline declaration ${declaration}`
    : `${declaration} from "${candidate.selector.text}"`
}
