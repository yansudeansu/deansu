import { describe, expect, it } from 'vitest'

import {
  analyzeCustomPropertyDependencies,
  detectPotentialStyleConflicts,
  traceCustomPropertyDependencies,
} from '../../packages/core/src/index.js'

import { readFixtureLocation } from './helpers/fixture-location.js'
import { analyzeFixtureProject, editorialFixture } from './helpers/fixture-project.js'

describe('Editorial fixture', () => {
  it('discovers class definitions and references across documents', async () => {
    const { classIndex } = await analyzeFixtureProject(editorialFixture)

    const names = ['story-title', 'story-card', 'article-title', 'pull-quote']

    expect(
      names.map((name) => ({
        name,
        definitions: classIndex.findDefinitions(name).length,
        references: classIndex.findReferences(name).length,
      })),
    ).toEqual([
      { name: 'story-title', definitions: 2, references: 2 },
      { name: 'story-card', definitions: 1, references: 2 },
      { name: 'article-title', definitions: 3, references: 1 },
      { name: 'pull-quote', definitions: 1, references: 1 },
    ])
  })

  it('preserves nested class definitions and selector specificity', async () => {
    const index = await analyzeFixtureProject(editorialFixture)
    const definitions = index.classIndex.findDefinitions('story-title')

    expect(
      definitions.map(({ location }) => readFixtureLocation(editorialFixture, location)),
    ).toEqual(['.story-title', '.story-title'])

    expect(
      definitions.map(({ selectorLocation }) =>
        readFixtureLocation(editorialFixture, selectorLocation),
      ),
    ).toEqual(['.story-title', '& .story-title'])

    const nestedRules = index
      .listStyleRules()
      .filter(({ selectors }) =>
        selectors.some(({ text }) => text === '& .story-title' || text === '&:hover'),
      )

    expect(
      nestedRules.map(({ selectors, nesting }) => ({
        selectors: selectors.map(({ text, specificity }) => ({ text, specificity })),
        nesting: nesting?.map(({ selectors: parents }) => parents.map(({ text }) => text)),
      })),
    ).toEqual([
      {
        selectors: [{ text: '& .story-title', specificity: [0, 2, 0] }],
        nesting: [['.story-card']],
      },
      {
        selectors: [{ text: '&:hover', specificity: [0, 2, 0] }],
        nesting: [['.story-card']],
      },
    ])
  })

  it('indexes custom properties and identifies the intentionally unresolved reference', async () => {
    const { customPropertyIndex } = await analyzeFixtureProject(editorialFixture)

    expect(
      customPropertyIndex.list().flatMap(({ definitions }) => definitions.map(({ name }) => name)),
    ).toEqual([
      '--base-space',
      '--space-section',
      '--reading-gap',
      '--ink',
      '--paper',
      '--muted',
      '--accent-color',
      '--heading-color',
      '--article-title-color',
      '--border-color',
    ])

    const analysis = analyzeCustomPropertyDependencies(customPropertyIndex)

    expect(analysis.dependencies).toHaveLength(30)

    expect(analysis.potentiallyUnresolvedReferences.map(({ name }) => name)).toEqual([
      '--feature-accent',
    ])

    expect(analysis.potentialCycles).toEqual([])
  })

  it.each([
    {
      name: '--reading-gap',
      selector: '.story-card',
      property: 'padding',
      chain: ['--reading-gap', '--space-section', '--base-space'],
    },
    {
      name: '--article-title-color',
      selector: '.article-title',
      property: 'color',
      chain: ['--article-title-color', '--heading-color', '--ink'],
    },
  ])('traces the dependency chain for $name', async ({ name, selector, property, chain }) => {
    const { customPropertyIndex } = await analyzeFixtureProject(editorialFixture)

    const reference = customPropertyIndex
      .findReferences(name)
      .find(
        ({ declaration, context }) =>
          declaration.property === property &&
          context.selectors.some(({ text }) => text === selector),
      )

    if (!reference) {
      throw new Error(`Expected a reference to ${name}`)
    }

    expect(readFixtureLocation(editorialFixture, reference.functionLocation)).toBe(`var(${name})`)

    const trace = traceCustomPropertyDependencies(customPropertyIndex, reference)

    expect(trace.dependencies.map(({ definition }) => definition.name)).toEqual(chain)
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])
  })

  it('traces a nested fallback without treating it as a resolved primary reference', async () => {
    const { customPropertyIndex } = await analyzeFixtureProject(editorialFixture)

    const [reference] = customPropertyIndex.findReferences('--feature-accent')

    if (!reference?.fallback) {
      throw new Error('Expected the feature accent reference and its fallback')
    }

    expect(readFixtureLocation(editorialFixture, reference.functionLocation)).toBe(
      'var(--feature-accent, var(--accent-color))',
    )

    expect(readFixtureLocation(editorialFixture, reference.fallback.location)).toBe(
      reference.fallback.text,
    )

    expect(reference.fallback.text.trim()).toBe('var(--accent-color)')

    const trace = traceCustomPropertyDependencies(customPropertyIndex, reference)

    expect(trace.dependencies.map(({ definition }) => definition.name)).toEqual(['--accent-color'])

    expect(trace.potentiallyUnresolvedReferences.map(({ name }) => name)).toEqual([
      '--feature-accent',
    ])

    expect(trace.potentialCycles).toEqual([])
  })

  it('identifies potentially competing article styles under different conditions', async () => {
    const index = await analyzeFixtureProject(editorialFixture)
    const conflicts = detectPotentialStyleConflicts(index.listStyleRules())

    const candidates = conflicts.filter(
      ({ first, second }) =>
        first.selector.text === '.article-title' &&
        second.selector.text === '.article-title' &&
        first.declaration.property === 'font-size' &&
        second.declaration.property === 'font-size',
    )

    expect(
      candidates.map(({ first, second }) => ({
        first: {
          value: first.declaration.value,
          conditions: first.rule.conditions.map(({ kind }) => kind),
        },
        second: {
          value: second.declaration.value,
          conditions: second.rule.conditions.map(({ kind }) => kind),
        },
      })),
    ).toEqual([
      {
        first: { value: '2rem', conditions: [] },
        second: { value: '3rem', conditions: ['media'] },
      },
      {
        first: { value: '2rem', conditions: [] },
        second: { value: '2.5rem', conditions: ['container'] },
      },
      {
        first: { value: '3rem', conditions: ['media'] },
        second: { value: '2.5rem', conditions: ['container'] },
      },
    ])

    expect(
      candidates.map(({ importance, specificity, conditionOverlap, evidence }) => ({
        importance,
        specificity,
        conditionOverlap,
        evidence: evidence.kind,
      })),
    ).toEqual(
      Array.from({ length: 3 }, () => ({
        importance: 'equal',
        specificity: 'equal',
        conditionOverlap: 'potentially-overlapping',
        evidence: 'inferred',
      })),
    )
  })
})
