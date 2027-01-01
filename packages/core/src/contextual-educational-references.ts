/**
 * Official educational documentation for contextual analysis concepts.
 *
 * References are independent of explanation wording, analysis evaluation,
 * consumer presentation and network access.
 */

export type ContextualEducationalReferenceProvider =
  'mdn' | 'w3c' | 'whatwg' | 'react' | 'angular' | 'vue' | 'svelte'

interface ReferenceDefinition {
  readonly id: string
  readonly provider: ContextualEducationalReferenceProvider
  readonly concepts: readonly [string, ...string[]]
  readonly url: `https://${string}`
}

export const contextualEducationalReferences = [
  {
    id: 'mdn.css-cascade',
    provider: 'mdn',
    concepts: ['css.cascade', 'css.source-order', 'css.inline-style'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Introduction',
  },
  {
    id: 'mdn.css-specificity',
    provider: 'mdn',
    concepts: ['css.specificity'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Specificity',
  },
  {
    id: 'mdn.css-importance',
    provider: 'mdn',
    concepts: ['css.importance'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/important',
  },
  {
    id: 'mdn.css-selectors',
    provider: 'mdn',
    concepts: ['css.selectors'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Selectors/Selectors_and_combinators',
  },
  {
    id: 'mdn.css-attribute-selectors',
    provider: 'mdn',
    concepts: ['css.attribute-selectors'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Attribute_selectors',
  },
  {
    id: 'mdn.css-pseudo-classes',
    provider: 'mdn',
    concepts: ['css.pseudo-classes'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Pseudo-classes',
  },
  {
    id: 'mdn.css-pseudo-elements',
    provider: 'mdn',
    concepts: ['css.pseudo-elements'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Pseudo-elements',
  },
  {
    id: 'mdn.css-nesting',
    provider: 'mdn',
    concepts: ['css.nesting'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Nesting',
  },
  {
    id: 'mdn.css-media-queries',
    provider: 'mdn',
    concepts: ['css.media-queries'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries',
  },
  {
    id: 'mdn.css-feature-queries',
    provider: 'mdn',
    concepts: ['css.feature-queries'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40supports',
  },
  {
    id: 'mdn.css-container-queries',
    provider: 'mdn',
    concepts: ['css.container-queries'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40container',
  },
  {
    id: 'mdn.css-layers',
    provider: 'mdn',
    concepts: ['css.layers'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40layer',
  },
  {
    id: 'mdn.css-scoping',
    provider: 'mdn',
    concepts: ['css.scoping'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40scope',
  },
  {
    id: 'mdn.css-shorthand',
    provider: 'mdn',
    concepts: ['css.shorthand'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Shorthand_properties',
  },
  {
    id: 'mdn.css-logical-properties',
    provider: 'mdn',
    concepts: ['css.logical-properties'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Logical_properties_and_values',
  },
  {
    id: 'mdn.css-inheritance',
    provider: 'mdn',
    concepts: ['css.inheritance'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Inheritance',
  },
  {
    id: 'mdn.css-wide-keywords',
    provider: 'mdn',
    concepts: ['css.wide-keywords'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Textual_data_types',
  },
  {
    id: 'mdn.css-current-color',
    provider: 'mdn',
    concepts: ['css.current-color'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value',
  },
  {
    id: 'mdn.css-value-grammar',
    provider: 'mdn',
    concepts: ['css.value-grammar'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax',
  },
  {
    id: 'mdn.css-import',
    provider: 'mdn',
    concepts: ['css.stylesheet-import'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40import',
  },
  {
    id: 'w3c.css-cascade',
    provider: 'w3c',
    concepts: [
      'css.cascade',
      'css.source-order',
      'css.inline-style',
      'css.importance',
      'css.layers',
      'css.shorthand',
      'css.inheritance',
      'css.wide-keywords',
      'css.stylesheet-import',
    ],
    url: 'https://www.w3.org/TR/css-cascade-5/',
  },
  {
    id: 'w3c.css-specificity',
    provider: 'w3c',
    concepts: ['css.specificity'],
    url: 'https://www.w3.org/TR/selectors-4/#specificity',
  },
  {
    id: 'w3c.css-selectors',
    provider: 'w3c',
    concepts: [
      'css.selectors',
      'css.attribute-selectors',
      'css.pseudo-classes',
      'css.pseudo-elements',
    ],
    url: 'https://www.w3.org/TR/selectors-4/',
  },
  {
    id: 'w3c.css-nesting',
    provider: 'w3c',
    concepts: ['css.nesting'],
    url: 'https://www.w3.org/TR/css-nesting-1/',
  },
  {
    id: 'w3c.css-media-queries',
    provider: 'w3c',
    concepts: ['css.media-queries'],
    url: 'https://www.w3.org/TR/mediaqueries-4/',
  },
  {
    id: 'w3c.css-feature-queries',
    provider: 'w3c',
    concepts: ['css.feature-queries'],
    url: 'https://www.w3.org/TR/css-conditional-3/',
  },
  {
    id: 'w3c.css-container-queries',
    provider: 'w3c',
    concepts: ['css.container-queries'],
    url: 'https://www.w3.org/TR/css-conditional-5/',
  },
  {
    id: 'w3c.css-scoping',
    provider: 'w3c',
    concepts: ['css.scoping'],
    url: 'https://www.w3.org/TR/css-cascade-6/',
  },
  {
    id: 'w3c.css-logical-properties',
    provider: 'w3c',
    concepts: ['css.logical-properties'],
    url: 'https://www.w3.org/TR/css-logical-1/',
  },
  {
    id: 'w3c.css-current-color',
    provider: 'w3c',
    concepts: ['css.current-color'],
    url: 'https://www.w3.org/TR/css-color-4/',
  },
  {
    id: 'w3c.css-value-grammar',
    provider: 'w3c',
    concepts: ['css.value-grammar'],
    url: 'https://www.w3.org/TR/css-values-4/',
  },
  {
    id: 'mdn.html-style-attribute',
    provider: 'mdn',
    concepts: ['html.style-attribute'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style',
  },
  {
    id: 'mdn.html-class-attribute',
    provider: 'mdn',
    concepts: ['html.class-attribute'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/class',
  },
  {
    id: 'mdn.html-link-element',
    provider: 'mdn',
    concepts: ['html.stylesheet-link'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/link',
  },
  {
    id: 'mdn.html-style-element',
    provider: 'mdn',
    concepts: ['html.style-element'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/style',
  },
  {
    id: 'whatwg.html-style-attribute',
    provider: 'whatwg',
    concepts: ['html.style-attribute'],
    url: 'https://html.spec.whatwg.org/multipage/dom.html#the-style-attribute',
  },
  {
    id: 'whatwg.html-link-element',
    provider: 'whatwg',
    concepts: ['html.stylesheet-link'],
    url: 'https://html.spec.whatwg.org/multipage/semantics.html#the-link-element',
  },
  {
    id: 'whatwg.html-style-element',
    provider: 'whatwg',
    concepts: ['html.style-element'],
    url: 'https://html.spec.whatwg.org/multipage/semantics.html#the-style-element',
  },
  {
    id: 'whatwg.html-selector-case-sensitivity',
    provider: 'whatwg',
    concepts: ['html.selector-case-sensitivity'],
    url: 'https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors',
  },
  {
    id: 'mdn.shadow-dom',
    provider: 'mdn',
    concepts: ['web.shadow-dom'],
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM',
  },
  {
    id: 'whatwg.shadow-dom',
    provider: 'whatwg',
    concepts: ['web.shadow-dom'],
    url: 'https://dom.spec.whatwg.org/',
  },
  {
    id: 'w3c.shadow-dom-scoping',
    provider: 'w3c',
    concepts: ['web.shadow-dom'],
    url: 'https://www.w3.org/TR/css-scoping-1/',
  },
  {
    id: 'react.styling',
    provider: 'react',
    concepts: ['react.class-name', 'react.inline-style'],
    url: 'https://react.dev/reference/react-dom/components/common',
  },
  {
    id: 'react.conditional-rendering',
    provider: 'react',
    concepts: ['react.conditional-rendering'],
    url: 'https://react.dev/learn/conditional-rendering',
  },
  {
    id: 'angular.component-styling',
    provider: 'angular',
    concepts: ['angular.view-encapsulation', 'angular.host-selectors', 'angular.deep-selectors'],
    url: 'https://angular.dev/guide/components/styling',
  },
  {
    id: 'angular.template-binding',
    provider: 'angular',
    concepts: ['angular.class-binding', 'angular.style-binding'],
    url: 'https://angular.dev/guide/templates/binding',
  },
  {
    id: 'angular.control-flow',
    provider: 'angular',
    concepts: ['angular.conditional-rendering'],
    url: 'https://angular.dev/guide/templates/control-flow',
  },
  {
    id: 'vue.scoped-css',
    provider: 'vue',
    concepts: [
      'vue.scoped-css',
      'vue.deep-selectors',
      'vue.global-selectors',
      'vue.slotted-selectors',
    ],
    url: 'https://vuejs.org/api/sfc-css-features',
  },
  {
    id: 'vue.class-style-binding',
    provider: 'vue',
    concepts: ['vue.class-binding', 'vue.style-binding'],
    url: 'https://vuejs.org/guide/essentials/class-and-style.html',
  },
  {
    id: 'vue.conditional-rendering',
    provider: 'vue',
    concepts: ['vue.conditional-rendering'],
    url: 'https://vuejs.org/guide/essentials/conditional.html',
  },
  {
    id: 'svelte.scoped-styles',
    provider: 'svelte',
    concepts: ['svelte.scoped-styles'],
    url: 'https://svelte.dev/docs/svelte/scoped-styles',
  },
  {
    id: 'svelte.global-styles',
    provider: 'svelte',
    concepts: ['svelte.global-selectors'],
    url: 'https://svelte.dev/docs/svelte/global-styles',
  },
  {
    id: 'svelte.class-directives',
    provider: 'svelte',
    concepts: ['svelte.class-binding'],
    url: 'https://svelte.dev/docs/svelte/class',
  },
  {
    id: 'svelte.style-directives',
    provider: 'svelte',
    concepts: ['svelte.style-binding'],
    url: 'https://svelte.dev/docs/svelte/style',
  },
  {
    id: 'svelte.conditional-rendering',
    provider: 'svelte',
    concepts: ['svelte.conditional-rendering'],
    url: 'https://svelte.dev/docs/svelte/if',
  },
] as const satisfies readonly ReferenceDefinition[]

export type ContextualEducationalReference = (typeof contextualEducationalReferences)[number]

export type ContextualEducationalReferenceId = ContextualEducationalReference['id']

export type ContextualEducationalConcept = ContextualEducationalReference['concepts'][number]

/**
 * Returns documentation associated with an educational concept.
 *
 * Concept selection belongs to explanation association rather than
 * the reference catalog itself.
 */
export function getContextualEducationalReferences(
  concept: ContextualEducationalConcept,
): readonly ContextualEducationalReference[] {
  return contextualEducationalReferences.filter((reference) => {
    const concepts: readonly ContextualEducationalConcept[] = reference.concepts

    return concepts.includes(concept)
  })
}
