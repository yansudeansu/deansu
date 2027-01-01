import type { ContextualEducationalConcept } from './contextual-educational-references.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type ReasonConceptsByFamily = {
  readonly [Family in ContextualExplanationReason['family']]: Readonly<
    Record<
      Extract<ContextualExplanationReason, { readonly family: Family }>['code'],
      readonly ContextualEducationalConcept[]
    >
  >
}

const priorityReasonConcepts = {
  importance: ['css.importance'],
  'inline-precedence': ['css.inline-style'],
  specificity: ['css.specificity'],
  'source-order': ['css.source-order'],
} as const satisfies ReasonConceptsByFamily['priority']

/**
 * Associates recorded explanation reasons with educational concepts.
 *
 * Empty associations are intentional when a reason does not independently
 * identify a relevant educational concept. Additional associations may
 * be established from structured parameters and supporting evidence.
 *
 * Reason associations do not evaluate applicability, declaration priority
 * or runtime cascade behavior.
 */
export const contextualExplanationReasonConcepts = {
  applicability: {
    match: ['css.selectors'],
    'no-match': [],
    conditional: [],
    uncertain: [],
    unsupported: [],
    'outside-scope': [],
    inactive: [],
  },

  priority: priorityReasonConcepts,

  'conditional-priority': {
    ...priorityReasonConcepts,
    'unresolved-specificity': ['css.specificity'],
    'unresolved-source-order': ['css.source-order'],
    'no-leading-declaration': ['css.cascade'],
    'same-declaration': [],
  },

  ranking: {
    established: ['css.cascade'],
    conditional: ['css.cascade'],
    uncertain: ['css.cascade'],
    unsupported: ['css.cascade'],
    empty: ['css.cascade'],
  },

  limitation: {
    'missing-specificity': ['css.specificity'],
    'selector-provenance': [],
    'rule-provenance': [],
    'selector-origin': [],
    'unknown-nesting': ['css.nesting'],
    'unknown-layers': ['css.layers'],
    'cascade-layer': ['css.layers'],
    'declaration-provenance': [],
    'property-overlap': [],
    'shorthand-value': ['css.shorthand'],
    'grammar-mismatch': ['css.value-grammar'],
    'cascade-rollback': ['css.wide-keywords'],
  },

  'ordering-limitation': {
    'framework-unavailable': [],
    'framework-incomplete': [],
    'external-discovery-unavailable': [],
    'occurrence-mismatch': [],
    'root-interpretation-unavailable': [],
    'root-interpretation-failed': [],
    'stylesheet-interpretation-incomplete': [],
    'import-discovery-unavailable': [],
    'import-resolution-restricted': ['css.stylesheet-import'],
    'imported-interpretation-unavailable': ['css.stylesheet-import'],
    'import-unsupported': ['css.stylesheet-import'],
    'imported-interpretation-failed': ['css.stylesheet-import'],
    'runtime-order-unavailable': [],
    'multiple-inline-styles': ['css.inline-style'],
  },

  'property-relationship': {
    direct: [],
    shorthand: ['css.shorthand'],
    overlapping: [],
  },

  conflict: {
    established: ['css.cascade'],
    excluded: [],
    conditional: [],
    uncertain: [],
    unsupported: [],
  },

  contribution: {
    leading: ['css.cascade'],
    overridden: ['css.cascade'],
    'partially-overridden': ['css.cascade'],
    excluded: [],
    unresolved: [],
  },

  inheritance: {
    'default-inheritance': ['css.inheritance'],
    'explicit-inheritance': ['css.inheritance'],
    'authored-declaration': ['css.inheritance'],
    'explicit-initial': ['css.inheritance', 'css.wide-keywords'],
    'document-root-initial': ['css.inheritance'],
    'unresolved-ranking': [],
    'unresolved-value': [],
    'parent-unavailable': [],
    'parent-uncertain': [],
  },
} as const satisfies ReasonConceptsByFamily
