import { describeDeclaration } from './contextual-declaration-english.js'
import type { ExplanationInheritanceParameters } from './contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type InheritanceReason = Extract<ContextualExplanationReason, { family: 'inheritance' }>['code']

/**
 * Explains an existing inheritance trace step without computing
 * declaration values or inferring additional parent relationships.
 */
export function formatContextualInheritanceEnglish(
  reason: InheritanceReason,
  parameters: ExplanationInheritanceParameters,
): string {
  const property = `"${parameters.property}"`
  const element = `<${parameters.tagName}>`
  const parent =
    parameters.ancestorTagName === undefined
      ? 'its parent element'
      : `its parent <${parameters.ancestorTagName}> element`
  const declaration =
    parameters.declaration === undefined
      ? 'the authored declaration'
      : describeDeclaration(parameters.declaration)

  switch (reason) {
    case 'default-inheritance':
      return `No applicable authored declaration for ${property} was established on ${element}. The property inherits from ${parent}.`

    case 'explicit-inheritance':
      return `The established declaration ${declaration} on ${element} requests inheritance of ${property} from ${parent}.`

    case 'authored-declaration':
      return `The established declaration ${declaration} supplies the authored value for ${property} on ${element}.`

    case 'explicit-initial':
      return `The established declaration ${declaration} on ${element} requests the initial value of ${property} instead of inheriting from its parent.`

    case 'document-root-initial':
      return `Inheritance of ${property} reaches the document root ${element}, where the initial value applies.`

    case 'unresolved-ranking':
      if (parameters.rankingStatus === 'conditional') {
        return `Inheritance of ${property} on ${element} cannot be fully established because declaration priority depends on unresolved conditions.`
      }

      if (parameters.rankingStatus === 'unsupported') {
        return `Inheritance of ${property} on ${element} cannot be fully established with the currently supported declaration priority analysis.`
      }

      return `Inheritance of ${property} on ${element} cannot be fully established because its declaration ranking is unresolved.`

    case 'unresolved-value':
      return `The established declaration ${declaration} on ${element} has a value that cannot be resolved by the current analysis.`

    case 'parent-unavailable':
      return `Inheritance of ${property} on ${element} cannot be followed because its parent element is unavailable to the analysis.`

    case 'parent-uncertain':
      return `Inheritance of ${property} on ${element} cannot be followed because its parent relationship is uncertain.`
  }
}
