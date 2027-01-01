import type { InlineStyleFinding, SelectorCompound, StyleSelector } from '@deansu/contracts'
import { getSourceLocationKey } from './style-identity.js'
import type { ContextualEducationalConcept } from './contextual-educational-references.js'
import type { ContextualExplanation } from './contextual-explanation.js'
import type {
  ExplanationApplicabilityEvidence,
  ExplanationMarkupEvidence,
} from './contextual-explanation-evidence.js'

/**
 * Retrieves the original normalized markup evidence, when available.
 */
export function getTargetMarkupEvidence(
  explanation: ContextualExplanation,
): ExplanationMarkupEvidence | undefined {
  for (const evidence of explanation.evidence) {
    if (evidence.kind === 'target') {
      return evidence.markup
    }
  }

  return undefined
}

/**
 * Associates authored stylesheet semantics with their established
 * framework context. Styling adapter identity is not framework identity.
 */
export function addOwnedStylesheetConcepts(
  concepts: Set<ContextualEducationalConcept>,
  evidence: ExplanationApplicabilityEvidence,
  markup: ExplanationMarkupEvidence | undefined,
): void {
  const { occurrence, resource } = evidence.occurrence

  if (
    markup === undefined ||
    (markup.frameworkId ?? markup.adapterId) === null ||
    resource.location.uri !== markup.ownerUri ||
    (resource.frameworkId !== undefined &&
      resource.frameworkId !== (markup.frameworkId ?? markup.adapterId))
  ) {
    return
  }

  const scopes = evidence.applicability.scope.scopes

  if ((markup.frameworkId ?? markup.adapterId) === 'html' && markup.contextKind === 'document') {
    const rootKind =
      occurrence.kind === 'imported' ? occurrence.analysis.origin.kind : occurrence.kind

    if (rootKind === 'embedded') {
      concepts.add('html.style-element')
    } else {
      concepts.add('html.stylesheet-link')
    }
  }

  const hasOwnedComponentScope = scopes.some(
    (scope) => scope.kind === 'component' && scope.owner.uri === markup.ownerUri,
  )

  const hasOwnedShadowScope = scopes.some(
    (scope) =>
      scope.kind === 'shadow-root' &&
      (scope.owner?.uri ?? resource.component?.uri) === markup.ownerUri,
  )

  switch (markup.frameworkId ?? markup.adapterId) {
    case 'angular':
      if (hasOwnedComponentScope || hasOwnedShadowScope) {
        concepts.add('angular.view-encapsulation')
      }
      break

    case 'vue':
      if (hasOwnedComponentScope) {
        concepts.add('vue.scoped-css')
      }
      break

    case 'svelte':
      if (hasOwnedComponentScope) {
        concepts.add('svelte.scoped-styles')
      }
      break
  }
}

/**
 * Collects recorded class and attribute constraints on the selector subject.
 *
 * Functional selector arguments retain the same subject. Ancestor and
 * sibling constraints are not attributed to the selected markup element.
 */
function getSubjectMarkupConstraints(pattern: readonly SelectorCompound[]): {
  readonly classNames: ReadonlySet<string>
  readonly classAttribute: boolean
  readonly defaultAttributeComparison: boolean
} {
  const classNames = new Set<string>()
  let classAttribute = false
  let defaultAttributeComparison = false

  function visit(compounds: readonly SelectorCompound[]): void {
    const subject = compounds[compounds.length - 1]

    if (subject === undefined) {
      return
    }

    for (const test of subject.tests) {
      if (test.kind === 'class') {
        classNames.add(test.name)
      }

      if (test.kind === 'attribute') {
        if (test.name === 'class') {
          classAttribute = true
        }

        if (test.operator !== null && test.caseSensitivity === 'default') {
          defaultAttributeComparison = true
        }
      }

      if (test.kind === 'functional') {
        for (const argument of test.selectors) {
          visit(argument)
        }
      }
    }
  }

  visit(pattern)

  return {
    classNames,
    classAttribute,
    defaultAttributeComparison,
  }
}

/**
 * Associates recorded subject selector constraints with normalized
 * markup class and attribute evidence.
 *
 * This does not independently establish class membership, attribute
 * matching or selector applicability.
 */
export function addMarkupSelectorConcepts(
  concepts: Set<ContextualEducationalConcept>,
  markup: ExplanationMarkupEvidence | undefined,
  selector: StyleSelector,
): void {
  if (markup === undefined || selector.pattern === undefined) {
    return
  }

  const constraints = getSubjectMarkupConstraints(selector.pattern)

  if (
    (markup.frameworkId ?? markup.adapterId) === 'html' &&
    markup.contextKind === 'document' &&
    constraints.defaultAttributeComparison
  ) {
    concepts.add('html.selector-case-sensitivity')
  }

  if (constraints.classNames.size === 0 && !constraints.classAttribute) {
    return
  }

  const hasClassAttribute = markup.attributes.some((attribute) => attribute.name === 'class')

  const hasClassBinding = (markup.dynamicAttributes ?? []).some(
    (attribute) =>
      (attribute.kind === 'expression' && attribute.name === 'class') ||
      (attribute.kind === 'class-toggle' &&
        (constraints.classAttribute || constraints.classNames.has(attribute.name))),
  )

  switch (markup.frameworkId ?? markup.adapterId) {
    case 'html':
      concepts.add('html.class-attribute')
      return

    case 'react':
      if (
        markup.classEvidence !== undefined ||
        markup.attributes.some(
          (attribute) => attribute.name === 'className' || attribute.name === 'class',
        ) ||
        (markup.dynamicAttributes ?? []).some(
          (attribute) =>
            attribute.kind === 'expression' &&
            (attribute.name === 'className' || attribute.name === 'class'),
        )
      ) {
        concepts.add('react.class-name')
      }
      return

    case 'angular':
      if (hasClassBinding) {
        concepts.add('angular.class-binding')
      }
      break

    case 'vue':
      if (hasClassBinding) {
        concepts.add('vue.class-binding')
      }
      break

    case 'svelte':
      if (hasClassBinding) {
        concepts.add('svelte.class-binding')
      }
      break
  }

  if (hasClassAttribute) {
    concepts.add('html.class-attribute')
  }
}

function getInlineStyleConcept(
  markup: ExplanationMarkupEvidence | undefined,
  finding: InlineStyleFinding | undefined,
): ContextualEducationalConcept | undefined {
  if (markup === undefined || finding === undefined) {
    return undefined
  }

  if ((markup.frameworkId ?? markup.adapterId) === 'html' && markup.contextKind === 'document') {
    return 'html.style-attribute'
  }

  if ((markup.frameworkId ?? markup.adapterId) === 'react') {
    return 'react.inline-style'
  }

  const hasFrameworkInputs =
    finding.declarationInputs !== undefined ||
    (finding.content === undefined && finding.entries.length > 0)

  if (hasFrameworkInputs) {
    switch (markup.frameworkId ?? markup.adapterId) {
      case 'angular':
        return 'angular.style-binding'

      case 'vue':
        return 'vue.style-binding'

      case 'svelte':
        return 'svelte.style-binding'
    }
  }

  const content = finding.content

  if (
    content !== undefined &&
    markup.attributes.some(
      (attribute) =>
        attribute.name === 'style' &&
        attribute.valueLocation !== undefined &&
        getSourceLocationKey(attribute.valueLocation) === getSourceLocationKey(content.location),
    )
  ) {
    return 'html.style-attribute'
  }

  return undefined
}

/**
 * Associates recorded inline styling findings with relevant documentation.
 * The originating framework and normalized input evidence establish
 * the association rather than authored expression text.
 */
export function addInlineStyleConcepts(
  concepts: Set<ContextualEducationalConcept>,
  explanation: ContextualExplanation,
): void {
  const markup = getTargetMarkupEvidence(explanation)

  function addFinding(finding: InlineStyleFinding | undefined): void {
    const concept = getInlineStyleConcept(markup, finding)

    if (concept !== undefined) {
      concepts.add(concept)
    }
  }

  for (const evidence of explanation.evidence) {
    if (evidence.kind === 'declaration' && evidence.origin === 'inline') {
      addFinding(evidence.finding)
    }

    if (evidence.kind === 'inline-style') {
      addFinding(evidence.finding)
    }

    if (
      evidence.kind === 'contextual-order' &&
      evidence.limitation.reason === 'multiple-inline-styles'
    ) {
      for (const inlineStyle of evidence.limitation.inlineStyles) {
        addFinding(inlineStyle.analysis.finding)
      }
    }
  }
}

/**
 * Associates already-established conditional markup presence
 * with the corresponding framework documentation.
 */
export function getConditionalRenderingConcept(
  frameworkId: string | null | undefined,
): ContextualEducationalConcept | undefined {
  switch (frameworkId) {
    case 'react':
      return 'react.conditional-rendering'

    case 'angular':
      return 'angular.conditional-rendering'

    case 'vue':
      return 'vue.conditional-rendering'

    case 'svelte':
      return 'svelte.conditional-rendering'

    default:
      return undefined
  }
}
