import type { StyleScope } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  evaluateClassScopeCompatibility,
  type ClassScopeContext,
  type ScopeCompatibility,
} from '../src/scope-compatibility.js'
import { createSourceLocationResolver } from '../src/source.js'

const resolve = createSourceLocationResolver({
  uri: 'file:///project/components.ts',
  languageId: 'typescript',
  content: 'Card Badge',
})

const card = resolve(0, 4)
const badge = resolve(5, 10)

const global: StyleScope = { kind: 'global' }
const component: StyleScope = { kind: 'component', owner: card }
const shadow: StyleScope = { kind: 'shadow-root', owner: card }
const unknown: StyleScope = { kind: 'unknown' }
const moduleScope: StyleScope = {
  kind: 'css-module',
  moduleUri: 'file:///project/card.module.css',
}
const cssScope: StyleScope = {
  kind: 'css-scope',
  text: '(.card)',
  location: card,
}

interface Scenario {
  readonly name: string
  readonly scopes: readonly StyleScope[]
  readonly consumer: ClassScopeContext
  readonly expected: ScopeCompatibility
}

const scenarios: readonly Scenario[] = [
  {
    name: 'preserves uncertainty without scope evidence',
    scopes: [],
    consumer: { component: card },
    expected: 'uncertain',
  },
  {
    name: 'allows potential global relationships',
    scopes: [global],
    consumer: { component: card },
    expected: 'potential',
  },
  {
    name: 'allows potential global relationships without component ownership',
    scopes: [global],
    consumer: {},
    expected: 'potential',
  },
  {
    name: 'restricts global styles across known shadow boundaries',
    scopes: [global],
    consumer: { component: card, shadowRoot: card },
    expected: 'restricted',
  },
  {
    name: 'recognizes equivalent component source identities',
    scopes: [component],
    consumer: { component: resolve(0, 4) },
    expected: 'potential',
  },
  {
    name: 'preserves uncertainty without a consuming component',
    scopes: [component],
    consumer: {},
    expected: 'uncertain',
  },
  {
    name: 'restricts unrelated component scopes',
    scopes: [component],
    consumer: { component: badge },
    expected: 'restricted',
  },
  {
    name: 'allows potential relationships through matching boundary evidence',
    scopes: [component],
    consumer: { component: badge, boundaryOwners: [card] },
    expected: 'potential',
  },
  {
    name: 'rejects boundary evidence belonging to another owner',
    scopes: [component],
    consumer: { component: badge, boundaryOwners: [badge] },
    expected: 'restricted',
  },
  {
    name: 'does not bypass shadow boundaries using component boundary evidence',
    scopes: [component],
    consumer: {
      component: badge,
      shadowRoot: badge,
      boundaryOwners: [card],
    },
    expected: 'restricted',
  },
  {
    name: 'allows potential relationships within the same shadow root',
    scopes: [shadow],
    consumer: { component: card, shadowRoot: card },
    expected: 'potential',
  },
  {
    name: 'restricts relationships between independent shadow roots',
    scopes: [shadow],
    consumer: { component: badge, shadowRoot: badge },
    expected: 'restricted',
  },
  {
    name: 'does not bypass shadow isolation using boundary owners',
    scopes: [shadow],
    consumer: {
      component: badge,
      shadowRoot: badge,
      boundaryOwners: [card],
    },
    expected: 'restricted',
  },
  {
    name: 'preserves uncertainty without a known consuming shadow root',
    scopes: [shadow],
    consumer: { component: badge },
    expected: 'uncertain',
  },
  {
    name: 'preserves uncertainty for ownerless shadow scopes',
    scopes: [{ kind: 'shadow-root' }],
    consumer: { shadowRoot: card },
    expected: 'uncertain',
  },
  {
    name: 'preserves uncertainty for CSS Module scopes',
    scopes: [moduleScope],
    consumer: { component: card },
    expected: 'uncertain',
  },
  {
    name: 'preserves uncertainty for CSS scope applicability',
    scopes: [cssScope],
    consumer: { component: card },
    expected: 'uncertain',
  },
  {
    name: 'preserves unknown styling scopes',
    scopes: [unknown],
    consumer: { component: card },
    expected: 'uncertain',
  },
  {
    name: 'preserves uncertainty alongside matching component scopes',
    scopes: [unknown, component],
    consumer: { component: card },
    expected: 'uncertain',
  },
  {
    name: 'preserves restrictions alongside unknown scopes',
    scopes: [unknown, component],
    consumer: { component: badge },
    expected: 'restricted',
  },
  {
    name: 'preserves restrictions independently of scope order',
    scopes: [component, unknown],
    consumer: { component: badge },
    expected: 'restricted',
  },
  {
    name: 'preserves additional restrictions after boundary interpretation',
    scopes: [component, cssScope],
    consumer: { component: badge, boundaryOwners: [card] },
    expected: 'uncertain',
  },
]

describe('Class scope compatibility', () => {
  it.each(scenarios)('$name', ({ scopes, consumer, expected }) => {
    expect(evaluateClassScopeCompatibility(scopes, consumer)).toBe(expected)
  })
})

describe('Combined component and shadow-root scopes', () => {
  const combinedScenarios: readonly Scenario[] = [
    {
      name: 'allows matching component and shadow-root scopes',
      scopes: [component, shadow],
      consumer: { component: card, shadowRoot: card },
      expected: 'potential',
    },
    {
      name: 'evaluates combined scopes independently of order',
      scopes: [shadow, component],
      consumer: { component: card, shadowRoot: card },
      expected: 'potential',
    },
    {
      name: 'restricts an unrelated component within a matching shadow root',
      scopes: [component, shadow],
      consumer: { component: badge, shadowRoot: card },
      expected: 'restricted',
    },
    {
      name: 'restricts a matching component within an unrelated shadow root',
      scopes: [component, shadow],
      consumer: { component: card, shadowRoot: badge },
      expected: 'restricted',
    },
    {
      name: 'preserves uncertainty for an unknown consuming shadow root',
      scopes: [component, shadow],
      consumer: { component: card },
      expected: 'uncertain',
    },
    {
      name: 'preserves uncertainty for an unknown shadow-root owner',
      scopes: [component, { kind: 'shadow-root' }],
      consumer: { component: card, shadowRoot: card },
      expected: 'uncertain',
    },
    {
      name: 'preserves additional unresolved scope restrictions',
      scopes: [component, shadow, cssScope],
      consumer: { component: card, shadowRoot: card },
      expected: 'uncertain',
    },
  ]

  it.each(combinedScenarios)('$name', ({ scopes, consumer, expected }) => {
    expect(evaluateClassScopeCompatibility(scopes, consumer)).toBe(expected)
  })
})
