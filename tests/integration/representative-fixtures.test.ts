import { describe, expect, it } from 'vitest'

import {
  analyzeFixtureProject,
  dashboardFixture,
  editorialFixture,
} from './helpers/fixture-project.js'

const scenarios = [
  {
    name: 'dashboard',
    project: dashboardFixture,
    ruleCount: 27,
    layers: ['reset', 'base', 'components', 'theme'],
    conditions: ['@media screen', '@media print', '@media screen and (min-width: 48rem)'],
  },
  {
    name: 'editorial',
    project: editorialFixture,
    ruleCount: 29,
    layers: ['tokens', 'layout', 'article'],
    conditions: [
      '@media screen and (min-width: 48rem)',
      '@media (min-width: 48rem)',
      '@supports (display: grid)',
      '@container article (min-width: 30rem)',
    ],
  },
]

describe.each(scenarios)('$name fixture', ({ project, ruleCount, layers, conditions }) => {
  it('analyzes every source document successfully', async () => {
    const index = await analyzeFixtureProject(project)

    expect(index.size).toBe(5)

    expect(index.list().map(({ document }) => document)).toEqual(project.documents)

    expect(index.list().map(({ result }) => result.status)).toEqual(
      project.documents.map(() => 'complete'),
    )

    expect(index.list().flatMap(({ result }) => result.diagnostics)).toEqual([])
  })

  it('preserves the expected style rules and contexts', async () => {
    const index = await analyzeFixtureProject(project)
    const rules = index.listStyleRules()

    expect(rules).toHaveLength(ruleCount)

    expect([
      ...new Set(rules.flatMap((rule) => (rule.layers ?? []).map((layer) => layer.name))),
    ]).toEqual(layers)

    expect([
      ...new Set(
        rules.flatMap((rule) => rule.conditions.map((condition) => condition.text.trim())),
      ),
    ]).toEqual(conditions)
  })
})
