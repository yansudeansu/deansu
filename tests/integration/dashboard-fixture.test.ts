import { describe, expect, it } from 'vitest'

import {
  analyzeCustomPropertyDependencies,
  detectPotentialStyleConflicts,
  traceCustomPropertyDependencies,
} from '../../packages/core/src/index.js'

import { readFixtureLocation } from './helpers/fixture-location.js'
import { analyzeFixtureProject, dashboardFixture } from './helpers/fixture-project.js'

describe('Dashboard fixture', () => {
  it('discovers class definitions and references across documents', async () => {
    const { classIndex } = await analyzeFixtureProject(dashboardFixture)

    const names = ['button', 'primary', 'card', 'legacy-banner', 'experimental-panel']

    expect(
      names.map((name) => ({
        name,
        definitions: classIndex.findDefinitions(name).length,
        references: classIndex.findReferences(name).length,
      })),
    ).toEqual([
      { name: 'button', definitions: 3, references: 4 },
      { name: 'primary', definitions: 2, references: 2 },
      { name: 'card', definitions: 4, references: 3 },
      { name: 'legacy-banner', definitions: 1, references: 0 },
      { name: 'experimental-panel', definitions: 0, references: 1 },
    ])
  })

  it('preserves authored class locations and source relationships', async () => {
    const { classIndex } = await analyzeFixtureProject(dashboardFixture)

    const definitions = classIndex.findDefinitions('button')
    const references = classIndex.findReferences('button')

    expect(
      definitions.map(({ location }) => readFixtureLocation(dashboardFixture, location)),
    ).toEqual(['.button', '.button', '.button'])

    expect(
      references.map(({ location }) => readFixtureLocation(dashboardFixture, location)),
    ).toEqual(['button', 'button', 'button', 'button'])

    expect(
      definitions.map((definition) => classIndex.findRelationshipsForDefinition(definition).length),
    ).toEqual([4, 4, 4])

    expect(
      references.map((reference) => classIndex.findRelationshipsForReference(reference).length),
    ).toEqual([3, 3, 3, 3])

    expect(
      references.flatMap((reference) =>
        classIndex.findRelationshipsForReference(reference).map(({ evidence }) => evidence.kind),
      ),
    ).toEqual(Array.from({ length: 12 }, () => 'source'))
  })

  it('indexes custom properties without unresolved references or cycles', async () => {
    const { customPropertyIndex } = await analyzeFixtureProject(dashboardFixture)

    expect(
      customPropertyIndex.list().flatMap(({ definitions }) => definitions.map(({ name }) => name)),
    ).toEqual(['--spacing-unit', '--space-card', '--surface', '--text', '--accent'])

    const analysis = analyzeCustomPropertyDependencies(customPropertyIndex)

    expect(analysis.dependencies).toHaveLength(19)
    expect(analysis.potentiallyUnresolvedReferences).toEqual([])
    expect(analysis.potentialCycles).toEqual([])
  })

  it('traces a component spacing dependency to its underlying token', async () => {
    const { customPropertyIndex } = await analyzeFixtureProject(dashboardFixture)

    const reference = customPropertyIndex
      .findReferences('--space-card')
      .find(
        ({ declaration, context }) =>
          declaration.property === 'padding' &&
          context.selectors.some(({ text }) => text === '.card'),
      )

    if (!reference) {
      throw new Error('Expected the card spacing reference')
    }

    expect(readFixtureLocation(dashboardFixture, reference.functionLocation)).toBe(
      'var(--space-card)',
    )

    const trace = traceCustomPropertyDependencies(customPropertyIndex, reference)

    expect(trace.dependencies.map(({ definition }) => definition.name)).toEqual([
      '--space-card',
      '--spacing-unit',
    ])

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])
  })

  it('identifies competing button declarations across cascade layers', async () => {
    const index = await analyzeFixtureProject(dashboardFixture)
    const conflicts = detectPotentialStyleConflicts(index.listStyleRules())

    const candidates = conflicts.filter(
      ({ first, second }) =>
        first.selector.text === '.button' &&
        second.selector.text === '.button.primary' &&
        first.declaration.property === 'background-color' &&
        second.declaration.property === 'background-color' &&
        second.declaration.important,
    )

    expect(candidates).toHaveLength(1)

    expect(candidates[0]).toMatchObject({
      first: {
        declaration: {
          value: 'var(--surface)',
          important: false,
        },
        rule: {
          layers: [{ name: 'components' }],
        },
      },
      second: {
        declaration: {
          important: true,
        },
        rule: {
          layers: [{ name: 'theme' }],
        },
      },
      overlappingProperties: ['background-color'],
      importance: 'second',
      specificity: 'second',
      conditionOverlap: 'unconditional',
      evidence: {
        kind: 'inferred',
      },
    })
  })

  it('identifies competing component spacing declarations', async () => {
    const index = await analyzeFixtureProject(dashboardFixture)
    const conflicts = detectPotentialStyleConflicts(index.listStyleRules())

    const candidates = conflicts.filter(
      ({ first, second }) =>
        first.selector.text === '.card' &&
        second.selector.text === '.card.compact' &&
        first.declaration.property === 'padding' &&
        second.declaration.property === 'padding',
    )

    expect(candidates).toHaveLength(1)

    expect(candidates[0]).toMatchObject({
      importance: 'equal',
      specificity: 'second',
      conditionOverlap: 'unconditional',
      evidence: {
        kind: 'inferred',
      },
    })
  })

  it('excludes conflicts between mutually exclusive screen and print conditions', async () => {
    const index = await analyzeFixtureProject(dashboardFixture)
    const rules = index.listStyleRules()
    const conflicts = detectPotentialStyleConflicts(rules)

    const mediaRules = rules.filter(
      ({ selectors, conditions }) =>
        selectors.some(({ text }) => text === '.card') &&
        conditions.some(({ mediaType }) => mediaType !== undefined),
    )

    expect(
      mediaRules.flatMap(({ conditions }) => conditions.map(({ mediaType }) => mediaType)),
    ).toEqual(['screen', 'print'])

    expect(
      conflicts.filter(({ first, second }) => {
        const mediaTypes = [...first.rule.conditions, ...second.rule.conditions].map(
          ({ mediaType }) => mediaType,
        )

        return mediaTypes.includes('screen') && mediaTypes.includes('print')
      }),
    ).toEqual([])
  })
})
