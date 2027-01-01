import { describe, expect, it } from 'vitest'
import {
  addMarkupSelectorConcepts,
  getConditionalRenderingConcept,
} from '../src/contextual-explanation-framework-concepts.js'
import type { ExplanationMarkupEvidence } from '../src/contextual-explanation-evidence.js'

import {
  contextualEducationalReferences,
  getContextualEducationalReferences,
  type ContextualEducationalConcept,
  type ContextualEducationalReferenceProvider,
} from '../src/contextual-educational-references.js'

const cssConcepts = [
  'css.cascade',
  'css.specificity',
  'css.importance',
  'css.source-order',
  'css.inline-style',
  'css.selectors',
  'css.attribute-selectors',
  'css.pseudo-classes',
  'css.pseudo-elements',
  'css.nesting',
  'css.media-queries',
  'css.feature-queries',
  'css.container-queries',
  'css.layers',
  'css.scoping',
  'css.shorthand',
  'css.logical-properties',
  'css.inheritance',
  'css.wide-keywords',
  'css.current-color',
  'css.value-grammar',
  'css.stylesheet-import',
] as const satisfies readonly ContextualEducationalConcept[]

const platformConcepts = [
  ['html.style-attribute', ['mdn', 'whatwg']],
  ['html.class-attribute', ['mdn']],
  ['html.stylesheet-link', ['mdn', 'whatwg']],
  ['html.style-element', ['mdn', 'whatwg']],
  ['html.selector-case-sensitivity', ['whatwg']],
  ['web.shadow-dom', ['mdn', 'whatwg', 'w3c']],
  ['react.class-name', ['react']],
  ['react.inline-style', ['react']],
  ['react.conditional-rendering', ['react']],
  ['angular.view-encapsulation', ['angular']],
  ['angular.host-selectors', ['angular']],
  ['angular.deep-selectors', ['angular']],
  ['angular.class-binding', ['angular']],
  ['angular.style-binding', ['angular']],
  ['angular.conditional-rendering', ['angular']],
  ['vue.scoped-css', ['vue']],
  ['vue.deep-selectors', ['vue']],
  ['vue.global-selectors', ['vue']],
  ['vue.slotted-selectors', ['vue']],
  ['vue.class-binding', ['vue']],
  ['vue.style-binding', ['vue']],
  ['vue.conditional-rendering', ['vue']],
  ['svelte.scoped-styles', ['svelte']],
  ['svelte.global-selectors', ['svelte']],
  ['svelte.class-binding', ['svelte']],
  ['svelte.style-binding', ['svelte']],
  ['svelte.conditional-rendering', ['svelte']],
] as const satisfies readonly (readonly [
  ContextualEducationalConcept,
  readonly ContextualEducationalReferenceProvider[],
])[]

const providerHosts: Record<ContextualEducationalReferenceProvider, readonly string[]> = {
  mdn: ['developer.mozilla.org'],
  w3c: ['www.w3.org'],
  whatwg: ['html.spec.whatwg.org', 'dom.spec.whatwg.org'],
  react: ['react.dev'],
  angular: ['angular.dev'],
  vue: ['vuejs.org'],
  svelte: ['svelte.dev'],
}

describe('contextual educational references', () => {
  it('preserves unique reference identities', () => {
    const ids = contextualEducationalReferences.map((reference) => reference.id)

    expect(new Set(ids).size).toBe(ids.length)

    for (const reference of contextualEducationalReferences) {
      expect(reference.id).toMatch(/^[a-z][a-z0-9-]*[.][a-z][a-z0-9-]*$/)

      expect(reference.id.startsWith(reference.provider + '.')).toBe(true)
    }
  })

  it('preserves unique documentation destinations', () => {
    const urls = contextualEducationalReferences.map((reference) => reference.url)

    expect(new Set(urls).size).toBe(urls.length)
  })

  it('uses secure official documentation destinations', () => {
    for (const reference of contextualEducationalReferences) {
      const match = /^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/.exec(reference.url)

      expect(match).not.toBeNull()
      expect(providerHosts[reference.provider]).toContain(match?.[1])
    }
  })

  it('associates every reference with distinct concepts', () => {
    for (const reference of contextualEducationalReferences) {
      expect(reference.concepts.length).toBeGreaterThan(0)

      expect(new Set(reference.concepts).size).toBe(reference.concepts.length)
    }
  })

  it('provides MDN and W3C references for shared CSS concepts', () => {
    for (const concept of cssConcepts) {
      const references = getContextualEducationalReferences(concept)

      const providers = new Set(references.map((reference) => reference.provider))

      expect([...providers].sort(), concept).toEqual(['mdn', 'w3c'])
    }
  })

  it('preserves platform and framework reference ownership', () => {
    for (const [concept, expectedProviders] of platformConcepts) {
      const references = getContextualEducationalReferences(concept)

      const providers = new Set(references.map((reference) => reference.provider))

      expect([...providers].sort(), concept).toEqual([...expectedProviders].sort())
    }
  })

  it('covers the complete educational concept inventory', () => {
    const expected = new Set<ContextualEducationalConcept>([
      ...cssConcepts,
      ...platformConcepts.map(([concept]) => concept),
    ])

    const actual = new Set<ContextualEducationalConcept>(
      contextualEducationalReferences.flatMap<ContextualEducationalConcept>(
        (reference) => reference.concepts,
      ),
    )

    expect(actual).toEqual(expected)
  })

  it('reuses documentation across related concepts', () => {
    const cascade = getContextualEducationalReferences('css.cascade')
    const sourceOrder = getContextualEducationalReferences('css.source-order')

    expect(sourceOrder).toEqual(cascade)

    const scoped = getContextualEducationalReferences('vue.scoped-css')
    const deep = getContextualEducationalReferences('vue.deep-selectors')

    expect(deep).toEqual(scoped)
    expect(deep).toHaveLength(1)
  })

  it('distinguishes native CSS scoping from framework styling', () => {
    const nativeScoping = getContextualEducationalReferences('css.scoping')

    const vueScoping = getContextualEducationalReferences('vue.scoped-css')

    const svelteScoping = getContextualEducationalReferences('svelte.scoped-styles')

    const angularScoping = getContextualEducationalReferences('angular.view-encapsulation')

    expect(nativeScoping.map((reference) => reference.provider)).toEqual(['mdn', 'w3c'])

    expect(vueScoping.map((reference) => reference.provider)).toEqual(['vue'])

    expect(svelteScoping.map((reference) => reference.provider)).toEqual(['svelte'])

    expect(angularScoping.map((reference) => reference.provider)).toEqual(['angular'])
  })

  it('preserves deterministic reference identities and ordering', () => {
    const references = getContextualEducationalReferences('css.specificity')

    expect(references.map((reference) => reference.id)).toEqual([
      'mdn.css-specificity',
      'w3c.css-specificity',
    ])

    expect(getContextualEducationalReferences('css.specificity')).toEqual(references)
  })
})

describe('Framework-specific conditional rendering concepts', () => {
  it.each([
    ['react', 'react.conditional-rendering'],
    ['angular', 'angular.conditional-rendering'],
    ['vue', 'vue.conditional-rendering'],
    ['svelte', 'svelte.conditional-rendering'],
  ] as const)(
    'associates %s with its own conditional rendering semantics',
    (frameworkId, concept) => {
      expect(getConditionalRenderingConcept(frameworkId)).toBe(concept)
    },
  )

  it.each(['script', 'html', 'unknown', null, undefined])(
    'does not infer framework semantics from %s',
    (frameworkId) => {
      expect(getConditionalRenderingConcept(frameworkId)).toBeUndefined()
    },
  )
})

describe('Markup explanation framework provenance', () => {
  it.each([
    ['script', 'react', true],
    ['angular', 'react', true],
    ['react', undefined, true],
    ['react', 'angular', false],
    ['script', undefined, false],
  ] as const)(
    'uses semantic identity for adapter %s and provenance %s',
    (adapterId, frameworkId, expectedReactConcept) => {
      const markup: ExplanationMarkupEvidence = {
        adapterId,
        ownerUri: 'file:///project/component.tsx',
        contextKind: 'document',
        attributes: [],
        dynamicAttributes: [],
        classEvidence: {
          established: ['card'],
          possible: [],
          complete: true,
        },
        ...(frameworkId === undefined ? {} : { frameworkId }),
      }

      const concepts = new Set<ContextualEducationalConcept>()

      const selector: Parameters<typeof addMarkupSelectorConcepts>[2] = {
        text: '.card',
        location: {
          uri: 'file:///project/component.css',
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 5, offset: 5 },
          },
        },
        provenance: { kind: 'authored' },
        pattern: [
          {
            combinator: null,
            tests: [{ kind: 'class', name: 'card' }],
          },
        ],
      }

      addMarkupSelectorConcepts(concepts, markup, selector)

      expect(concepts.has('react.class-name')).toBe(expectedReactConcept)

      expect(getConditionalRenderingConcept(markup.frameworkId ?? markup.adapterId)).toBe(
        expectedReactConcept
          ? 'react.conditional-rendering'
          : frameworkId === 'angular'
            ? 'angular.conditional-rendering'
            : undefined,
      )
    },
  )
})
