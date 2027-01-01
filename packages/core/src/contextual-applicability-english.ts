import type { ContextualApplicabilityOutcome } from './contextual-applicability.js'
import type { ExplanationApplicabilityParameters } from './contextual-explanation-parameters.js'

/**
 * Formats an existing applicability decision without independently
 * evaluating selectors, conditions, resource activation or scope.
 */
export function formatContextualApplicabilityEnglish(
  outcome: ContextualApplicabilityOutcome,
  parameters: ExplanationApplicabilityParameters,
): string {
  const selector = `"${parameters.selector.text}"`
  const target = `<${parameters.tagName}>`

  switch (outcome) {
    case 'match':
      return `${selector} applies to the selected ${target} element.`

    case 'no-match':
      return `${selector} does not match the selected ${target} element.`

    case 'inactive': {
      const reasons: string[] = []

      if (parameters.activation === 'no-match') {
        if (parameters.resourceLimitations.includes('disabled')) {
          reasons.push('the stylesheet is disabled')
        }

        if (parameters.resourceLimitations.includes('inert')) {
          reasons.push('the stylesheet is in an inert context')
        }

        if (reasons.length === 0) {
          reasons.push('the stylesheet is inactive')
        }
      }

      if (parameters.presence === 'no-match') {
        reasons.push('the element is not active in this context')
      }

      return reasons.length === 0
        ? `${selector} is inactive in this context.`
        : `${selector} does not apply because ${reasons.join(' and ')}.`
    }

    case 'outside-scope':
      return `${selector} does not apply because the selected element is outside its style scope.`

    case 'conditional': {
      const requirements: string[] = []

      for (const condition of parameters.conditions) {
        const kind = condition.kind === 'other' ? 'style' : condition.kind

        requirements.push(`the ${kind} condition "${condition.text}" is satisfied`)
      }

      if (parameters.resourceLimitations.includes('alternate')) {
        requirements.push('the alternate stylesheet is active')
      }

      if (parameters.presence === 'conditional') {
        requirements.push('the element is present')
      }

      if (parameters.selectorMatch === 'conditional') {
        requirements.push('its required selector state is satisfied')
      }

      return requirements.length === 0
        ? `${selector} applies only under certain conditions.`
        : `${selector} applies only when ${requirements.join(' and ')}.`
    }

    case 'uncertain': {
      if (parameters.association === 'uncertain' && parameters.boundaryKinds.length > 0) {
        return `Whether ${selector} applies cannot be established because its stylesheet association is uncertain and it crosses a style boundary.`
      }

      if (parameters.association === 'uncertain') {
        return `Whether ${selector} applies cannot be established because its stylesheet association is uncertain.`
      }

      if (parameters.boundaryKinds.length > 0) {
        return `Whether ${selector} applies cannot be established across the style boundary.`
      }

      if (parameters.scopeCompatibility === 'uncertain') {
        return `Whether ${selector} applies cannot be established because its style scope is uncertain.`
      }

      if (parameters.presence === 'uncertain') {
        return `Whether ${selector} applies cannot be established because the element's presence is uncertain.`
      }

      return `There is not enough information to establish whether ${selector} applies to the selected ${target} element.`
    }

    case 'unsupported': {
      if (parameters.importDiagnosticCodes.length > 0) {
        return `Whether ${selector} applies cannot be established because its stylesheet import could not be fully analyzed.`
      }

      if (parameters.resourceLimitations.includes('unsupported')) {
        return `Whether ${selector} applies cannot be established because its stylesheet has unsupported behavior.`
      }

      if (parameters.selectorMatch === 'unsupported' && parameters.nestingDepth === undefined) {
        return `Whether ${selector} applies cannot be established because its nesting context is unavailable.`
      }

      if (
        parameters.selectorMatch === 'unsupported' &&
        parameters.selectorOrigin === 'inherited' &&
        parameters.nestingDepth === 0
      ) {
        return `Whether ${selector} applies cannot be established because its enclosing selector is unavailable.`
      }

      return `Whether ${selector} applies cannot be established with the currently supported analysis.`
    }
  }
}
