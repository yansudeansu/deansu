import { describe, expect, it } from 'vitest'
import { evaluateContextualRuleApplicability } from '../../packages/core/src/contextual-applicability.js'
import { explainContextualApplicability } from '../../packages/core/src/contextual-applicability-explanation.js'
import { formatContextualExplanationEnglish } from '../../packages/core/src/contextual-explanation-english.js'
import { createExplanationTargetEvidence } from '../../packages/core/src/contextual-explanation-evidence.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import {
  getMarkupContextKey,
  getMarkupTargetKey,
} from '../../packages/core/src/markup-context-identity.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

import {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from '../../packages/core/src/contextual-explanation.js'

const root = 'file:///tests/fixtures/projects/contextual-applicability-explanation/'

function formatApplicability(explanation: ContextualExplanation): string {
  if (!isContextualExplanationFamily(explanation, 'applicability')) {
    throw new Error('Expected applicability explanation')
  }

  return formatContextualExplanationEnglish(explanation)
}

async function analyze(
  css: string,
  head = '<link rel="stylesheet" href="./style.css">',
  html = `<!doctype html><html><head>${head}</head><body><article class="card"><p class="description">Description</p></article></body></html>`,
) {
  const fixture = {
    name: 'contextual-applicability-explanation',
    documents: [
      {
        uri: root + 'index.html',
        languageId: 'html',
        content: html,
      },
      {
        uri: root + 'style.css',
        languageId: 'css',
        content: css,
      },
    ],
  }

  const { analyzer } = createFixtureProjectAnalyzer(fixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  const project = update.result
  const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
  const associations = collectContextualStylesheets(project, contexts)
  const association = associations.find(
    ({ context }) => context.documentUri === root + 'index.html',
  )

  if (!association) {
    throw new Error('Expected markup context')
  }

  const targets = collectMarkupTargets(association.context)
  const target = targets.find(({ element }) => element.tagName === 'p')

  if (!target) {
    throw new Error('Expected markup target')
  }

  const results = association.occurrences.flatMap((occurrence) => {
    const ordered = occurrence.occurrence

    if (ordered.kind !== 'external') {
      throw new Error('Expected external stylesheet evidence')
    }

    return ordered.analysis.result.rules.flatMap((rule) =>
      evaluateContextualRuleApplicability(
        target,
        occurrence,
        rule,
        project.componentStyleBoundaries,
      ).map((applicability) => ({
        occurrence,
        applicability,
        explanation: explainContextualApplicability(target, occurrence, applicability),
      })),
    )
  })

  return { fixture, target, targets, results }
}

describe('Contextual explanations for established applicability', () => {
  it.each([
    ['.description', [0, 1, 0]],
    ['.card .description', [0, 2, 0]],
  ])('explains established applicability for %s', async (selector, specificity) => {
    const { fixture, target, results } = await analyze(`${selector} { color: red; }`)

    expect(results).toHaveLength(1)

    const result = results[0]

    if (!result) {
      throw new Error('Expected applicability explanation')
    }

    const { applicability, explanation, occurrence } = result

    expect(applicability.outcome).toBe('match')
    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'match',
    })
    expect(explanation.parameters).toEqual({
      selector: { text: selector, specificity },
      tagName: 'p',
      selectorMatch: 'match',
      activation: 'match',
      association: 'match',
      presence: 'match',
      scopeCompatibility: 'potential',
      conditions: [],
      resourceLimitations: [],
      scopeKinds: ['global'],
      boundaryKinds: [],
      importDiagnosticCodes: [],
      selectorOrigin: 'authored',
      nestingDepth: 0,
    })
    expect(formatApplicability(explanation)).toBe(
      `"${selector}" applies to the selected <p> element.`,
    )

    expect(explanation.evidence).toHaveLength(3)

    const applicabilityEvidence = explanation.evidence.find(
      (evidence) => evidence.kind === 'applicability',
    )

    expect(applicabilityEvidence?.occurrence).toBe(occurrence)
    expect(applicabilityEvidence?.applicability).toBe(applicability)
    expect(Object.isFrozen(applicabilityEvidence)).toBe(true)

    const targetEvidence = explanation.evidence.find((evidence) => evidence.kind === 'target')
    const selectorEvidence = explanation.evidence.find((evidence) => evidence.kind === 'selector')

    if (!targetEvidence?.location || !selectorEvidence) {
      throw new Error('Expected authored target and selector evidence')
    }

    expect(targetEvidence.contextKey).toBe(getMarkupContextKey(target.context))
    expect(targetEvidence.targetKey).toBe(getMarkupTargetKey(target))
    expect(targetEvidence.location.uri).toBe(root + 'index.html')
    expect(readFixtureLocation(fixture, targetEvidence.location)).toBe(
      '<p class="description">Description</p>',
    )

    expect(selectorEvidence.occurrenceKey).toBe(occurrence.key)
    expect(selectorEvidence.location).toEqual(applicability.selector.location)
    expect(selectorEvidence.provenance).toEqual(applicability.selector.provenance)
    expect(selectorEvidence.location.uri).toBe(root + 'style.css')
    expect(readFixtureLocation(fixture, selectorEvidence.location)).toBe(selector)
  })

  it('preserves established applicability independently of declaration priority', async () => {
    const { results } = await analyze(
      '.card .description { color: red; } .description { color: blue; }',
    )

    expect(results).toHaveLength(2)
    expect(results.map(({ explanation }) => explanation.reason)).toEqual([
      { family: 'applicability', code: 'match' },
      { family: 'applicability', code: 'match' },
    ])
    expect(results.map(({ explanation }) => explanation.evidence.map(({ kind }) => kind))).toEqual([
      ['target', 'selector', 'applicability'],
      ['target', 'selector', 'applicability'],
    ])
  })

  it('preserves independent applicability for selector alternatives', async () => {
    const { results } = await analyze('.description, .card p, .missing { color: red; }')

    expect(results).toHaveLength(3)
    expect(results.map(({ explanation }) => explanation.reason)).toEqual([
      { family: 'applicability', code: 'match' },
      { family: 'applicability', code: 'match' },
      { family: 'applicability', code: 'no-match' },
    ])
    expect(results.map(({ applicability }) => applicability.selector.text)).toEqual([
      '.description',
      '.card p',
      '.missing',
    ])
    expect(results.map(({ explanation }) => formatApplicability(explanation))).toEqual([
      '".description" applies to the selected <p> element.',
      '".card p" applies to the selected <p> element.',
      '".missing" does not match the selected <p> element.',
    ])

    expect(results[0]?.applicability.selector.location).not.toEqual(
      results[1]?.applicability.selector.location,
    )
  })

  it('distinguishes repeated stylesheet occurrences without changing authored locations', async () => {
    const { results } = await analyze(
      '.description { color: red; }',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./style.css">',
    )

    expect(results).toHaveLength(2)

    const first = results[0]?.explanation.evidence.find((evidence) => evidence.kind === 'selector')
    const second = results[1]?.explanation.evidence.find((evidence) => evidence.kind === 'selector')

    if (!first || !second) {
      throw new Error('Expected selector evidence for both occurrences')
    }

    expect(first.occurrenceKey).not.toBe(second.occurrenceKey)
    expect(first.location).toEqual(second.location)
    expect(first.provenance).toEqual(second.provenance)
  })

  it('preserves implicit target identity without inventing a source location', async () => {
    const { targets } = await analyze(
      '',
      '',
      '<!doctype html><p class="description">Description</p>',
    )
    const target = targets.find(({ element }) => element.origin === 'implicit')

    if (!target) {
      throw new Error('Expected implicit markup target')
    }

    const evidence = createExplanationTargetEvidence(target)

    expect(evidence).toEqual({
      kind: 'target',
      contextKey: getMarkupContextKey(target.context),
      targetKey: getMarkupTargetKey(target),
      markup: {
        ownerUri: target.context.ownerUri,
        adapterId: 'html',
        contextKind: 'document',
        attributes: [],
        classEvidence: {
          established: [],
          possible: [],
          complete: true,
        },
        structuralEvidence: {
          presence: 'established',
          multiplicity: 'single',
          parent: 'unknown',
          children: 'established',
        },
      },
    })
    expect(evidence).not.toHaveProperty('location')
  })
})

describe('Contextual explanations for stylesheet activation', () => {
  it.each([
    {
      attributes: 'rel="stylesheet" disabled',
      outcome: 'inactive',
      limitation: 'disabled',
      message: '".description" does not apply because the stylesheet is disabled.',
    },
    {
      attributes: 'rel="alternate stylesheet" title="Alternative"',
      outcome: 'conditional',
      limitation: 'alternate',
      message: '".description" applies only when the alternate stylesheet is active.',
    },
  ])(
    'explains $limitation stylesheet activation',
    async ({ attributes, outcome, limitation, message }) => {
      const { results } = await analyze(
        '.description { color: red; }',
        `<link ${attributes} href="./style.css">`,
      )

      expect(results).toHaveLength(1)

      const result = results[0]

      if (!result) {
        throw new Error('Expected stylesheet applicability explanation')
      }

      expect(result.explanation.reason).toEqual({
        family: 'applicability',
        code: outcome,
      })
      expect(result.explanation.parameters).toMatchObject({
        selectorMatch: 'match',
        resourceLimitations: [limitation],
      })
      expect(formatApplicability(result.explanation)).toBe(message)
    },
  )
})

describe('Contextual explanations for conditional applicability', () => {
  it.each([
    {
      css: '@media screen { .description { color: red; } }',
      kind: 'media',
    },
    {
      css: '@supports (display: grid) { .description { color: red; } }',
      kind: 'supports',
    },
    {
      css: '@container (width > 20rem) { .description { color: red; } }',
      kind: 'container',
    },
  ])('preserves authored $kind condition evidence', async ({ css, kind }) => {
    const { results } = await analyze(css)

    expect(results).toHaveLength(1)

    const result = results[0]

    if (!result) {
      throw new Error('Expected conditional applicability explanation')
    }

    const { applicability, explanation } = result

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'conditional',
    })
    expect(applicability.conditions).toHaveLength(1)

    const condition = applicability.conditions[0]

    if (!condition) {
      throw new Error('Expected authored condition')
    }

    expect(condition.kind).toBe(kind)
    expect(explanation.parameters).toMatchObject({
      selectorMatch: 'match',
      conditions: [
        {
          kind,
          text: condition.text,
        },
      ],
    })
    expect(explanation.evidence).toContainEqual({
      kind: 'condition',
      location: condition.location,
    })

    expect(formatApplicability(explanation)).toBe(
      `".description" applies only when the ${kind} condition "${condition.text}" is satisfied.`,
    )
  })

  it('preserves conditional selector matching without inventing authored conditions', async () => {
    const { results } = await analyze('.description:hover { color: red; }')

    expect(results).toHaveLength(1)
    expect(results[0]?.explanation.reason).toEqual({
      family: 'applicability',
      code: 'conditional',
    })
    expect(results[0]?.explanation.parameters).toMatchObject({
      selectorMatch: 'conditional',
      conditions: [],
    })
    expect(results[0]?.explanation.evidence.filter(({ kind }) => kind === 'condition')).toEqual([])

    const result = results[0]

    if (!result) {
      throw new Error('Expected conditional applicability explanation')
    }

    expect(formatApplicability(result.explanation)).toBe(
      '".description:hover" applies only when its required selector state is satisfied.',
    )
  })
})
