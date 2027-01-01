import type { StyleRule } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { explainContextualPriority } from '../../packages/core/src/contextual-priority-explanation.js'
import {
  getContextualExplanationConcepts,
  getContextualExplanationEducationalReferences,
} from '../../packages/core/src/contextual-explanation-concepts.js'
import { getContextualEducationalReferences } from '../../packages/core/src/contextual-educational-references.js'
import { formatContextualExplanationEnglish } from '../../packages/core/src/contextual-explanation-english.js'
import { type ContextualExplanation } from '../../packages/core/src/contextual-explanation.js'
import { analyzeContextualPriority } from './helpers/fixture-contextual-priority.js'
import { readFixtureLocation } from './helpers/fixture-location.js'

function formatPriority(explanation: ContextualExplanation | undefined): string {
  if (!explanation) {
    throw new Error('Expected priority explanation')
  }

  return formatContextualExplanationEnglish(explanation)
}

describe('Educational references for shared CSS priority decisions', () => {
  it.each([
    {
      css: '.card { color: red } .card.card { color: blue }',
      reason: 'specificity',
      concept: 'css.specificity',
    },
    {
      css: '.card { color: red !important } .card { color: blue }',
      reason: 'importance',
      concept: 'css.importance',
    },
    {
      css: '.card { color: red } .card { color: blue }',
      reason: 'source-order',
      concept: 'css.source-order',
    },
  ] as const)(
    'associates only relevant educational references for $reason',
    async ({ css, reason, concept }) => {
      const { target, ranking } = await analyzeContextualPriority(css)

      expect(ranking.status).toBe('established')

      const explanations = explainContextualPriority(target, ranking)
      const explanation = explanations.find(
        (entry) => entry.reason.family === 'priority' && entry.reason.code === reason,
      )

      expect(explanation).toBeDefined()

      if (!explanation) {
        throw new Error('Expected priority explanation')
      }

      const concepts = getContextualExplanationConcepts(explanation)
      const references = getContextualExplanationEducationalReferences(explanation)
      const expected = getContextualEducationalReferences(concept)

      expect(concepts).toEqual([concept])
      expect(expected.length).toBeGreaterThan(0)
      expect(references).toEqual(expected)
      expect(new Set(references.map(({ id }) => id)).size).toBe(references.length)

      expect(Object.isFrozen(concepts)).toBe(true)
      expect(Object.isFrozen(references)).toBe(true)

      expect(getContextualExplanationConcepts(explanation)).toEqual(concepts)
      expect(getContextualExplanationEducationalReferences(explanation)).toEqual(references)
    },
  )
})

describe('Contextual ranking explanations', () => {
  it.each([
    {
      css: '.card { color: red }',
      status: 'established',
      hasLeading: true,
    },
    {
      css: '.card { color: red } #example:hover { color: blue }',
      status: 'conditional',
      hasLeading: true,
    },
    {
      css: '.card:hover { color: red }',
      status: 'conditional',
      hasLeading: false,
    },
    {
      css: '.card { color: red; color: revert-layer }',
      status: 'unsupported',
      hasLeading: true,
    },
    {
      css: '.card { color: revert-layer }',
      status: 'unsupported',
      hasLeading: false,
    },
    {
      css: '.missing { color: red }',
      status: 'empty',
      hasLeading: false,
    },
    {
      css: '',
      status: 'empty',
      hasLeading: false,
    },
  ])('explains $status ranking for $css', async ({ css, status, hasLeading }) => {
    const { target, ranking } = await analyzeContextualPriority(css)
    const explanations = explainContextualPriority(target, ranking)
    const summaries = explanations.filter(({ reason }) => reason.family === 'ranking')

    expect(ranking.status).toBe(status)
    expect(summaries).toHaveLength(1)
    expect(explanations[0]).toBe(summaries[0])
    expect(explanations.filter(({ reason }) => reason.family === 'ordering-limitation')).toEqual([])
    expect(summaries[0]).toMatchObject({
      reason: { family: 'ranking', code: status },
      parameters: {
        property: 'color',
        status,
        orderEstablished: true,
        conditionalCount: ranking.conditional.length,
        uncertainCount: ranking.uncertain.length,
        unsupportedCount: ranking.unsupported.length,
        excludedCount: ranking.excluded.length,
        unresolvedInlineStyleCount: 0,
      },
    })

    for (const excluded of ranking.excluded) {
      expect(summaries[0]?.evidence).toContainEqual(
        expect.objectContaining({
          kind: 'declaration',
          declarationKey: excluded.key,
          sourceKey: excluded.sourceKey,
          location: excluded.declaration.location,
        }),
      )
    }

    const message = formatPriority(summaries[0])

    switch (status) {
      case 'established':
        expect(message).toContain('The leading declaration for "color"')
        expect(message).toContain('"color: red"')
        break

      case 'conditional':
        expect(message).toContain(
          hasLeading
            ? 'a conditional declaration could take precedence.'
            : 'depends on conditions that are not established.',
        )
        break

      case 'unsupported':
        expect(message).toContain('cannot be established')
        expect(message.includes('provisional leading declaration')).toBe(hasLeading)
        break

      case 'empty':
        expect(message).toBe('No applicable authored declaration was established for "color".')
        break
    }

    if (hasLeading) {
      expect(summaries[0]?.parameters).toHaveProperty(
        'leading.declaration.value',
        ranking.leading?.declaration.value,
      )
    } else {
      expect(summaries[0]?.parameters).not.toHaveProperty('leading')
    }
  })

  it.each([
    {
      css: '.card { color: red }',
      hasLeading: true,
    },
    {
      css: '',
      hasLeading: false,
    },
  ])(
    'preserves uncertain ranking with incomplete stylesheet ordering for $css',
    async ({ css, hasLeading }) => {
      const { target, ranking } = await analyzeContextualPriority(
        css,
        'color',
        '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
      )

      const explanations = explainContextualPriority(target, ranking)

      expect(ranking.status).toBe('uncertain')
      expect(explanations[0]).toMatchObject({
        reason: { family: 'ranking', code: 'uncertain' },
        parameters: {
          property: 'color',
          status: 'uncertain',
          orderEstablished: false,
        },
      })

      const limitations = explanations.filter(
        ({ reason }) => reason.family === 'ordering-limitation',
      )

      expect(limitations).toHaveLength(1)
      expect(formatPriority(limitations[0])).toBe(
        'Cascade ordering for "color" cannot be fully established because a stylesheet interpretation is unavailable.',
      )
      expect(limitations[0]).toMatchObject({
        reason: {
          family: 'ordering-limitation',
          code: 'root-interpretation-unavailable',
        },
        parameters: {
          property: 'color',
          status: 'uncertain',
          orderEstablished: false,
          stylesheetOrderStatus: 'incomplete',
        },
      })

      const evidence = limitations[0]?.evidence.find((item) => item.kind === 'stylesheet-order')

      expect(evidence).toBeDefined()
      expect(evidence?.limitation).toBe(ranking.stylesheetOrder.limitations[0])
      expect(explanations[0]?.evidence.find((item) => item.kind === 'stylesheet-order')).toBe(
        evidence,
      )

      expect(Object.isFrozen(limitations[0])).toBe(true)
      expect(Object.isFrozen(limitations[0]?.reason)).toBe(true)
      expect(Object.isFrozen(limitations[0]?.parameters)).toBe(true)
      expect(Object.isFrozen(limitations[0]?.evidence)).toBe(true)
      expect(Object.isFrozen(evidence)).toBe(true)

      const message = formatPriority(explanations[0])

      expect(message).toContain('cascade ordering is unresolved')
      expect(message.includes('provisional leading declaration')).toBe(hasLeading)

      if (hasLeading) {
        expect(explanations[0]?.parameters).toHaveProperty('leading')
      } else {
        expect(explanations[0]?.parameters).not.toHaveProperty('leading')
      }
    },
  )

  it('rejects a ranking belonging to another markup target', async () => {
    const { targets, ranking } = await analyzeContextualPriority('.card { color: red }')

    const otherTarget = targets.find(({ element }) => element.tagName === 'body')

    if (!otherTarget) {
      throw new Error('Expected another markup target')
    }

    expect(() => explainContextualPriority(otherTarget, ranking)).toThrow(
      'Contextual ranking does not belong to the supplied markup target',
    )
  })

  it('preserves immutable explanation collections and records', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red } #example:hover { color: blue }',
    )

    const explanations = explainContextualPriority(target, ranking)

    expect(Object.isFrozen(explanations)).toBe(true)

    for (const explanation of explanations) {
      expect(Object.isFrozen(explanation)).toBe(true)
      expect(Object.isFrozen(explanation.reason)).toBe(true)
      expect(Object.isFrozen(explanation.parameters)).toBe(true)
      expect(Object.isFrozen(explanation.evidence)).toBe(true)

      for (const evidence of explanation.evidence) {
        expect(Object.isFrozen(evidence)).toBe(true)
      }
    }
  })
})

describe('Authored stylesheet ordering explanations', () => {
  it.each([
    {
      css: '@import "./missing.css"; .card { color: red }',
      code: 'imported-interpretation-unavailable',
    },
    {
      css: '@import "./missing.css" screen; .card { color: red }',
      code: 'import-unsupported',
    },
  ])('preserves $code evidence', async ({ css, code }) => {
    const { target, ranking } = await analyzeContextualPriority(css)
    const explanations = explainContextualPriority(target, ranking)
    const limitations = explanations.filter(({ reason }) => reason.family === 'ordering-limitation')

    expect(ranking.status).toBe('uncertain')
    expect(limitations).toHaveLength(1)
    expect(formatPriority(limitations[0])).toBe(
      code === 'import-unsupported'
        ? 'Cascade ordering for "color" cannot be fully established because a stylesheet import uses unsupported behavior.'
        : 'Cascade ordering for "color" cannot be fully established because an imported stylesheet interpretation is unavailable.',
    )
    expect(limitations[0]).toMatchObject({
      reason: { family: 'ordering-limitation', code },
      parameters: {
        property: 'color',
        status: 'uncertain',
        orderEstablished: false,
        stylesheetOrderStatus: 'incomplete',
      },
    })

    const evidence = limitations[0]?.evidence.find((item) => item.kind === 'stylesheet-order')

    expect(evidence).toBeDefined()
    expect(evidence?.limitation).toBe(ranking.stylesheetOrder.limitations[0])
    expect(explanations[0]?.evidence.find((item) => item.kind === 'stylesheet-order')).toBe(
      evidence,
    )
  })

  it('preserves independent explanations for simultaneous ordering limitations', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '@import "./missing-import.css"; .card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    const explanations = explainContextualPriority(target, ranking)
    const limitations = explanations.filter(({ reason }) => reason.family === 'ordering-limitation')

    expect(ranking.status).toBe('uncertain')
    expect(ranking.stylesheetOrder.limitations).toHaveLength(2)
    expect(limitations.map(({ reason }) => reason.code)).toEqual([
      'imported-interpretation-unavailable',
      'root-interpretation-unavailable',
    ])
    expect(limitations.map(formatPriority)).toEqual([
      'Cascade ordering for "color" cannot be fully established because an imported stylesheet interpretation is unavailable.',
      'Cascade ordering for "color" cannot be fully established because a stylesheet interpretation is unavailable.',
    ])

    const summaryEvidence = explanations[0]?.evidence.filter(
      (item) => item.kind === 'stylesheet-order',
    )

    expect(summaryEvidence).toHaveLength(2)

    for (const [index, explanation] of limitations.entries()) {
      const evidence = explanation.evidence.find((item) => item.kind === 'stylesheet-order')

      expect(explanation.evidence).toHaveLength(2)
      expect(evidence).toBeDefined()
      expect(evidence?.limitation).toBe(ranking.stylesheetOrder.limitations[index])
      expect(evidence).toBe(summaryEvidence?.[index])
      expect(Object.isFrozen(evidence)).toBe(true)
    }
  })
})

describe('Contextual declaration priority explanations', () => {
  it.each([
    {
      css: '.card { color: red } .card { color: blue }',
      reason: 'source-order',
      leadingValue: 'blue',
      competitorValue: 'red',
    },
    {
      css: '#example { color: red } .card { color: blue }',
      reason: 'specificity',
      leadingValue: 'red',
      competitorValue: 'blue',
    },
    {
      css: '.card { color: red !important } #example { color: blue }',
      reason: 'importance',
      leadingValue: 'red',
      competitorValue: 'blue',
    },
  ])(
    'explains $reason priority for $css',
    async ({ css, reason, leadingValue, competitorValue }) => {
      const { target, ranking } = await analyzeContextualPriority(css)
      const explanations = explainContextualPriority(target, ranking)
      const comparisons = explanations.filter(({ reason }) => reason.family === 'priority')

      expect(comparisons).toHaveLength(1)

      const message = formatPriority(comparisons[0])

      expect(message).toContain('takes precedence over')
      expect(message).toContain(`"color: ${competitorValue}"`)

      if (reason === 'importance') {
        expect(message).toContain(`"color: ${leadingValue} !important"`)
        expect(message).toContain('it is marked !important')
      } else {
        expect(message).toContain(`"color: ${leadingValue}"`)
        expect(message).toContain(
          reason === 'specificity'
            ? 'its selector has higher specificity'
            : 'it occurs later in source order',
        )
      }

      expect(comparisons[0]).toMatchObject({
        reason: { family: 'priority', code: reason },
        parameters: {
          property: 'color',
          status: 'established',
          orderEstablished: true,
          category: 'leading',
          candidate: {
            kind: 'stylesheet',
            declaration: {
              property: 'color',
              value: leadingValue + ' ',
            },
          },
          competitor: {
            kind: 'stylesheet',
            declaration: {
              property: 'color',
              value: competitorValue + ' ',
            },
          },
        },
      })
    },
  )

  it('explains inline precedence independently of selector specificity', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '#example { color: red }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    expect(formatPriority(comparison)).toContain('the inline declaration "color: blue"')
    expect(formatPriority(comparison)).toContain('it has inline style precedence')

    expect(comparison).toMatchObject({
      reason: { family: 'priority', code: 'inline-precedence' },
      parameters: {
        status: 'established',
        category: 'leading',
        candidate: {
          kind: 'inline',
          declaration: { value: 'blue' },
        },
        competitor: {
          kind: 'stylesheet',
          selector: { text: '#example', specificity: [1, 0, 0] },
          declaration: { value: 'red ' },
        },
      },
    })
  })

  it.each([
    {
      css: '.card { color: red } .card { color: blue }',
      reason: 'source-order',
      message:
        'The authored order places "color: blue" from ".card" ahead of "color: red" from ".card", but runtime cascade order is not established.',
    },
    {
      css: '.card { color: red } #example { color: blue }',
      reason: 'specificity',
      message:
        'For "color", "color: blue" from "#example" provisionally ranks ahead of "color: red" from ".card" because its selector has higher specificity.',
    },
    {
      css: '.card { color: red !important } #example { color: blue }',
      reason: 'importance',
      message:
        'For "color", "color: red !important" from ".card" provisionally ranks ahead of "color: blue" from "#example" because it is marked !important.',
    },
  ])('preserves provisional $reason comparisons', async ({ css, reason, message }) => {
    const { target, ranking } = await analyzeContextualPriority(
      css,
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    expect(formatPriority(comparison)).toBe(message)

    expect(comparison).toMatchObject({
      reason: { family: 'priority', code: reason },
      parameters: {
        status: 'uncertain',
        orderEstablished: false,
        category: 'leading',
      },
    })
  })
})

describe('Contextual conditional priority explanations', () => {
  it.each([
    {
      css: '.card { color: red !important } #example:hover { color: blue }',
      reason: 'importance',
      couldOverride: false,
      status: 'established',
    },
    {
      css: '.card { color: red } #example:hover { color: blue !important }',
      reason: 'importance',
      couldOverride: true,
      status: 'conditional',
    },
    {
      css: '.card { color: red } #example:hover { color: blue }',
      reason: 'specificity',
      couldOverride: true,
      status: 'conditional',
    },
    {
      css: '#example { color: red } .card:hover { color: blue }',
      reason: 'specificity',
      couldOverride: false,
      status: 'established',
    },
    {
      css: ':where(.card):hover { color: blue } .card { color: red }',
      reason: 'source-order',
      couldOverride: false,
      status: 'established',
    },
    {
      css: '.card { color: red } :where(.card):hover { color: blue }',
      reason: 'source-order',
      couldOverride: true,
      status: 'conditional',
    },
  ])(
    'explains conditional $reason comparison for $css',
    async ({ css, reason, couldOverride, status }) => {
      const { target, ranking } = await analyzeContextualPriority(css)
      const explanations = explainContextualPriority(target, ranking)
      const comparisons = explanations.filter(
        ({ reason }) => reason.family === 'conditional-priority',
      )

      expect(comparisons).toHaveLength(1)

      const message = formatPriority(comparisons[0])

      expect(message).toContain(couldOverride ? 'could override' : 'cannot override')
      expect(message).toContain('when its conditions are satisfied')

      switch (reason) {
        case 'importance':
          expect(message).toContain(
            couldOverride
              ? 'it is marked !important'
              : 'the competing declaration is marked !important',
          )
          break

        case 'specificity':
          expect(message).toContain(
            couldOverride
              ? 'its selector has higher specificity'
              : 'the competing selector has higher specificity',
          )
          break

        case 'source-order':
          expect(message).toContain(
            couldOverride
              ? 'it occurs later in source order'
              : 'the competing declaration occurs later in source order',
          )
          break
      }

      expect(comparisons[0]).toMatchObject({
        reason: { family: 'conditional-priority', code: reason },
        parameters: {
          property: 'color',
          status,
          orderEstablished: true,
          category: 'conditional',
          couldOverride,
          candidate: {
            declaration: { value: 'blue ' },
          },
          competitor: {
            declaration: { value: 'red ' },
          },
        },
      })
    },
  )

  it('explains conditional stylesheet competition against inline styles', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '#example:hover { color: red }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'conditional-priority')

    expect(formatPriority(comparison)).toContain('cannot override')
    expect(formatPriority(comparison)).toContain(
      'the competing declaration has inline style precedence',
    )

    expect(comparison).toMatchObject({
      reason: { family: 'conditional-priority', code: 'inline-precedence' },
      parameters: {
        status: 'established',
        category: 'conditional',
        couldOverride: false,
        candidate: { kind: 'stylesheet' },
        competitor: { kind: 'inline' },
      },
    })
  })

  it('explains local source order when another stylesheet is missing', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red } :where(.card):hover { color: blue }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'conditional-priority')

    expect(formatPriority(comparison)).toContain('because it occurs later in source order.')

    expect(comparison).toMatchObject({
      reason: {
        family: 'conditional-priority',
        code: 'source-order',
      },
      parameters: {
        status: 'uncertain',
        orderEstablished: false,
        category: 'conditional',
        couldOverride: true,
      },
    })
  })

  it('explains conditional competition with unresolved source order', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css"><style>:where(.card):hover { color: blue }</style>',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'conditional-priority')

    expect(formatPriority(comparison)).toContain(
      'cannot be established because source order is unresolved.',
    )

    expect(comparison).toMatchObject({
      reason: {
        family: 'conditional-priority',
        code: 'unresolved-source-order',
      },
      parameters: {
        status: 'uncertain',
        orderEstablished: false,
        category: 'conditional',
        couldOverride: true,
      },
    })
  })

  it('explains conditional declarations without an unconditional leader', async () => {
    const { target, ranking } = await analyzeContextualPriority('.card:hover { color: red }')

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'conditional-priority')

    expect(formatPriority(comparison)).toContain(
      'no unconditional leading declaration is established.',
    )

    expect(comparison).toMatchObject({
      reason: {
        family: 'conditional-priority',
        code: 'no-leading-declaration',
      },
      parameters: {
        status: 'conditional',
        category: 'conditional',
        couldOverride: true,
      },
    })
    expect(comparison?.parameters).not.toHaveProperty('competitor')
  })

  it('explains conditional alternatives of the leading declaration', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card, #example:hover { color: red }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'conditional-priority')

    expect(formatPriority(comparison)).toContain('not an independent override.')

    expect(comparison).toMatchObject({
      reason: {
        family: 'conditional-priority',
        code: 'same-declaration',
      },
      parameters: {
        status: 'established',
        category: 'conditional',
        couldOverride: false,
        candidate: {
          selector: { text: '#example:hover' },
        },
        competitor: {
          selector: { text: '.card' },
        },
      },
    })
  })

  it('preserves independent conditional selector alternative explanations', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '#example { color: red } #example:hover, .card:hover { color: blue }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparisons = explanations.filter(
      ({ reason }) => reason.family === 'conditional-priority',
    )

    expect(ranking.conditional).toHaveLength(1)
    expect(comparisons).toHaveLength(2)

    const relationships = explanations.filter(
      ({ reason }) => reason.family === 'property-relationship',
    )

    expect(relationships).toHaveLength(2)
    expect(relationships[1]).toMatchObject({
      reason: { family: 'property-relationship', code: 'direct' },
      parameters: {
        category: 'conditional',
        candidate: {
          selector: { text: '#example:hover' },
        },
      },
    })
    expect(comparisons[0]).toMatchObject({
      reason: { family: 'conditional-priority', code: 'specificity' },
      parameters: {
        couldOverride: true,
        candidate: { selector: { text: '#example:hover' } },
      },
    })
    expect(comparisons[1]).toMatchObject({
      reason: { family: 'conditional-priority', code: 'specificity' },
      parameters: {
        couldOverride: false,
        candidate: { selector: { text: '.card:hover' } },
      },
    })
  })

  it('does not generate conditional explanations without conditional candidates', async () => {
    const { target, ranking } = await analyzeContextualPriority('.card { color: red }')

    const explanations = explainContextualPriority(target, ranking)

    expect(explanations.filter(({ reason }) => reason.family === 'conditional-priority')).toEqual(
      [],
    )
  })
})

describe('Contextual priority limitation explanations', () => {
  it('explains cascade rollback as a participating limitation', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red; color: revert-layer }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const limitations = explanations.filter(({ reason }) => reason.family === 'limitation')

    expect(ranking.status).toBe('unsupported')
    expect(limitations).toHaveLength(1)
    expect(formatPriority(limitations[0])).toBe(
      'The priority of "color: revert-layer" from ".card" for "color" cannot be fully evaluated because cascade rollback is not yet supported.',
    )
    expect(limitations[0]).toMatchObject({
      reason: { family: 'limitation', code: 'cascade-rollback' },
      parameters: {
        property: 'color',
        status: 'unsupported',
        category: 'unsupported',
        candidate: {
          kind: 'stylesheet',
          declaration: { property: 'color', cssWideKeyword: 'revert-layer' },
          selector: { text: '.card' },
        },
      },
    })
  })

  it('preserves excluded limitations without treating them as ranking blockers', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red } .missing { color: revert-layer }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const limitations = explanations.filter(({ reason }) => reason.family === 'limitation')

    expect(ranking.status).toBe('established')
    expect(limitations).toHaveLength(1)
    expect(formatPriority(limitations[0])).toBe(
      'For "color", "color: revert-layer" from ".missing" is excluded from the current ranking. A separate analysis limitation remains: cascade rollback is not yet supported.',
    )
    expect(limitations[0]).toMatchObject({
      reason: { family: 'limitation', code: 'cascade-rollback' },
      parameters: {
        status: 'established',
        category: 'excluded',
        candidate: {
          selector: { text: '.missing' },
        },
      },
    })

    expect(explanations[0]).toMatchObject({
      reason: { family: 'ranking', code: 'established' },
      parameters: {
        unsupportedCount: 0,
        excludedCount: 1,
      },
    })

    const excluded = ranking.excluded[0]

    if (!excluded || excluded.kind !== 'stylesheet') {
      throw new Error('Expected excluded stylesheet declaration')
    }

    expect(explanations[0]?.evidence).toContainEqual(
      expect.objectContaining({
        kind: 'declaration',
        origin: 'stylesheet',
        declarationKey: excluded.key,
        sourceKey: excluded.sourceKey,
        occurrenceKey: excluded.occurrence.key,
        location: excluded.declaration.location,
        selectorLocation: excluded.selector.location,
      }),
    )
  })

  it('preserves missing specificity as a limitation rather than a conditional comparison', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card:hover { color: red }',
      'color',
      undefined,
      [],
      undefined,
      false,
      (rule) => ({
        ...rule,
        selectors: rule.selectors.map((selector) => {
          const result = { ...selector }
          delete result.specificity
          return result
        }),
      }),
    )

    const explanations = explainContextualPriority(target, ranking)

    expect(ranking.status).toBe('unsupported')
    expect(ranking.conditionalComparisons).toHaveLength(0)

    const limitation = explanations.find(
      ({ reason }) => reason.family === 'limitation' && reason.code === 'missing-specificity',
    )

    expect(formatPriority(limitation)).toBe(
      'The priority of "color: red" from ".card:hover" for "color" cannot be fully evaluated because its selector specificity is unavailable.',
    )
    expect(explanations).toContainEqual(
      expect.objectContaining({
        reason: { family: 'limitation', code: 'missing-specificity' },
        parameters: expect.objectContaining({
          category: 'unsupported',
          candidate: expect.objectContaining({
            selector: { text: '.card:hover' },
          }),
        }),
      }),
    )
    expect(explanations.filter(({ reason }) => reason.family === 'conditional-priority')).toEqual(
      [],
    )
  })

  it.each([
    {
      css: '@layer theme { .card { color: red; } }',
      property: 'color',
      limitations: ['cascade-layer'],
      messages: [
        'The priority of "color: red" from ".card" for "color" cannot be fully evaluated because cascade layer precedence is not yet supported.',
      ],
    },
    {
      css: '.card { margin: var(--spacing); }',
      property: 'margin-left',
      limitations: ['shorthand-value'],
      messages: [
        'The priority of "margin: var(--spacing)" from ".card" for "margin-left" cannot be fully evaluated because its shorthand value has not been established against the property grammar.',
      ],
    },
    {
      css: '.card { color: not-a-color; }',
      property: 'color',
      limitations: ['grammar-mismatch'],
      messages: [
        'The priority of "color: not-a-color" from ".card" for "color" cannot be fully evaluated because its value does not match the supported property grammar.',
      ],
    },
    {
      css: '.card { margin: invalid; }',
      property: 'margin-left',
      limitations: ['shorthand-value', 'grammar-mismatch'],
      messages: [
        'The priority of "margin: invalid" from ".card" for "margin-left" cannot be fully evaluated because its shorthand value has not been established against the property grammar.',
        'The priority of "margin: invalid" from ".card" for "margin-left" cannot be fully evaluated because its value does not match the supported property grammar.',
      ],
    },
    {
      css: '@layer theme { .card { color: revert-layer; } }',
      property: 'color',
      limitations: ['cascade-layer', 'cascade-rollback'],
      messages: [
        'The priority of "color: revert-layer" from ".card" for "color" cannot be fully evaluated because cascade layer precedence is not yet supported.',
        'The priority of "color: revert-layer" from ".card" for "color" cannot be fully evaluated because cascade rollback is not yet supported.',
      ],
    },
  ])(
    'preserves all limitation explanations for $css',
    async ({ css, property, limitations, messages }) => {
      const { target, ranking } = await analyzeContextualPriority(css, property)

      const explanations = explainContextualPriority(target, ranking)
      const limitationExplanations = explanations.filter(
        ({ reason }) => reason.family === 'limitation',
      )

      expect(ranking.status).toBe('unsupported')
      expect(ranking.unsupported).toHaveLength(1)
      expect(limitationExplanations.map(({ reason }) => reason.code)).toEqual(limitations)
      expect(limitationExplanations.map(formatPriority)).toEqual(messages)

      for (const explanation of limitationExplanations) {
        expect(explanation.parameters).toMatchObject({
          property,
          status: 'unsupported',
          category: 'unsupported',
          candidate: {
            kind: 'stylesheet',
          },
        })
        expect(explanation.evidence).toContainEqual(
          expect.objectContaining({
            kind: 'declaration',
            declarationKey: ranking.unsupported[0]?.key,
            sourceKey: ranking.unsupported[0]?.sourceKey,
          }),
        )
      }
    },
  )

  const provenanceCases: readonly {
    readonly limitation: string
    readonly description: string
    readonly transform: (rule: StyleRule) => StyleRule
  }[] = [
    {
      limitation: 'selector-provenance',
      description: 'its selector is not established as directly authored',
      transform: (rule) => ({
        ...rule,
        selectors: rule.selectors.map((selector) => ({
          ...selector,
          provenance: { kind: 'unknown' },
        })),
      }),
    },
    {
      limitation: 'rule-provenance',
      description: 'its style rule is not established as directly authored',
      transform: (rule) => ({
        ...rule,
        provenance: { kind: 'unknown' },
      }),
    },
    {
      limitation: 'selector-origin',
      description: 'its selector origin is unresolved',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.selectorOrigin
        return copy
      },
    },
    {
      limitation: 'unknown-nesting',
      description: 'its nesting context is unavailable',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.nesting
        return copy
      },
    },
    {
      limitation: 'unknown-layers',
      description: 'its cascade layer context is unavailable',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.layers
        return copy
      },
    },
    {
      limitation: 'declaration-provenance',
      description: 'its declaration is not established as directly authored',
      transform: (rule) => ({
        ...rule,
        declarations: rule.declarations.map((declaration) => ({
          ...declaration,
          provenance: { kind: 'unknown' },
        })),
      }),
    },
  ]

  it.each(provenanceCases)(
    'explains incomplete normalized evidence for $limitation',
    async ({ limitation, description, transform }) => {
      const { target, ranking } = await analyzeContextualPriority(
        '.card { color: red; }',
        'color',
        undefined,
        [],
        undefined,
        false,
        transform,
      )

      const explanations = explainContextualPriority(target, ranking)
      const limitationExplanations = explanations.filter(
        ({ reason }) => reason.family === 'limitation',
      )

      expect(ranking.status).toBe('unsupported')
      expect(ranking.unsupported).toHaveLength(1)
      expect(limitationExplanations).toHaveLength(1)

      expect(formatPriority(limitationExplanations[0])).toBe(
        `The priority of "color: red" from ".card" for "color" cannot be fully evaluated because ${description}.`,
      )
      expect(limitationExplanations[0]).toMatchObject({
        reason: { family: 'limitation', code: limitation },
        parameters: {
          property: 'color',
          status: 'unsupported',
          category: 'unsupported',
          candidate: {
            kind: 'stylesheet',
            selector: { text: '.card' },
            declaration: { property: 'color' },
          },
        },
      })
      expect(limitationExplanations[0]?.evidence).toContainEqual(
        expect.objectContaining({
          kind: 'declaration',
          declarationKey: ranking.unsupported[0]?.key,
          sourceKey: ranking.unsupported[0]?.sourceKey,
        }),
      )
    },
  )

  it('does not introduce limitations for supported declarations', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red } #example { color: blue }',
    )

    const explanations = explainContextualPriority(target, ranking)

    expect(ranking.status).toBe('established')
    expect(explanations.filter(({ reason }) => reason.family === 'limitation')).toEqual([])
  })
})

describe('Contextual property relationship explanations', () => {
  it('explains direct and shorthand declarations for the selected property', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { margin: 8px; margin-left: 16px }',
      'margin-left',
    )

    const explanations = explainContextualPriority(target, ranking)
    const relationships = explanations.filter(
      ({ reason }) => reason.family === 'property-relationship',
    )

    expect(ranking.status).toBe('established')
    expect(relationships).toHaveLength(2)
    expect(relationships.map(formatPriority)).toEqual([
      '"margin-left: 16px" from ".card" directly declares "margin-left".',
      '"margin: 8px" from ".card" is a shorthand declaration that includes "margin-left".',
    ])
    expect(relationships[0]).toMatchObject({
      reason: { family: 'property-relationship', code: 'direct' },
      parameters: {
        property: 'margin-left',
        category: 'leading',
        candidate: {
          propertyRelationship: 'direct',
          declaration: { property: 'margin-left' },
        },
      },
    })
    expect(relationships[1]).toMatchObject({
      reason: { family: 'property-relationship', code: 'shorthand' },
      parameters: {
        property: 'margin-left',
        category: 'lower-priority',
        candidate: {
          propertyRelationship: 'shorthand',
          declaration: { property: 'margin' },
        },
      },
    })
  })

  it('preserves a shorthand declaration as the leading candidate', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { margin-left: 16px; margin: 8px }',
      'margin-left',
    )

    const explanations = explainContextualPriority(target, ranking)
    const relationships = explanations.filter(
      ({ reason }) => reason.family === 'property-relationship',
    )

    expect(ranking.status).toBe('established')
    expect(relationships).toHaveLength(2)
    expect(relationships.map(formatPriority)).toEqual([
      '"margin: 8px" from ".card" is a shorthand declaration that includes "margin-left".',
      '"margin-left: 16px" from ".card" directly declares "margin-left".',
    ])
    expect(relationships[0]).toMatchObject({
      reason: { family: 'property-relationship', code: 'shorthand' },
      parameters: {
        property: 'margin-left',
        category: 'leading',
        candidate: {
          propertyRelationship: 'shorthand',
          declaration: { property: 'margin' },
        },
      },
    })
  })

  it('preserves logical and physical property overlap as unsupported', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { margin-left: 8px; margin-inline-start: 16px }',
      'margin-left',
    )

    const explanations = explainContextualPriority(target, ranking)

    expect(ranking.status).toBe('unsupported')
    expect(explanations).toContainEqual(
      expect.objectContaining({
        reason: { family: 'property-relationship', code: 'overlapping' },
        parameters: expect.objectContaining({
          property: 'margin-left',
          category: 'unsupported',
          candidate: expect.objectContaining({
            propertyRelationship: 'overlapping',
            declaration: expect.objectContaining({
              property: 'margin-inline-start',
            }),
          }),
        }),
      }),
    )
    const relationship = explanations.find(
      ({ reason }) => reason.family === 'property-relationship' && reason.code === 'overlapping',
    )

    expect(formatPriority(relationship)).toBe(
      '"margin-inline-start: 16px" from ".card" may affect "margin-left" through an overlapping property relationship.',
    )

    const limitation = explanations.find(
      ({ reason }) => reason.family === 'limitation' && reason.code === 'property-overlap',
    )

    expect(formatPriority(limitation)).toBe(
      'The priority of "margin-inline-start: 16px" from ".card" for "margin-left" cannot be fully evaluated because the property overlap cannot be fully resolved.',
    )
    expect(explanations).toContainEqual(
      expect.objectContaining({
        reason: { family: 'limitation', code: 'property-overlap' },
        parameters: expect.objectContaining({
          category: 'unsupported',
        }),
      }),
    )
  })
})

describe('Contextual priority explanation source evidence', () => {
  it('preserves authored target, selector, property and value locations', async () => {
    const { fixture, target, ranking } = await analyzeContextualPriority(
      '.card { color: red; } #example { color: blue; }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    if (!comparison) {
      throw new Error('Expected priority explanation')
    }

    const targetEvidence = comparison.evidence.find((evidence) => evidence.kind === 'target')
    const declarations = comparison.evidence.filter((evidence) => evidence.kind === 'declaration')

    if (!targetEvidence?.location) {
      throw new Error('Expected authored target evidence')
    }

    expect(targetEvidence.contextKey).toBe(ranking.contextKey)
    expect(targetEvidence.targetKey).toBe(ranking.targetKey)
    expect(readFixtureLocation(fixture, targetEvidence.location)).toBe(
      '<p id="example" class="card">Card</p>',
    )

    expect(declarations).toHaveLength(2)

    const candidates = [ranking.leading, ranking.lowerPriority[0]?.candidate]

    for (const [index, evidence] of declarations.entries()) {
      const candidate = candidates[index]

      if (
        candidate?.kind !== 'stylesheet' ||
        evidence.origin !== 'stylesheet' ||
        !evidence.propertyLocation ||
        !evidence.valueLocation
      ) {
        throw new Error('Expected complete stylesheet declaration evidence')
      }

      expect(evidence.declarationKey).toBe(candidate.key)
      expect(evidence.sourceKey).toBe(candidate.sourceKey)
      expect(evidence.occurrenceKey).toBe(candidate.occurrence.key)
      expect(evidence.location).toEqual(candidate.declaration.location)
      expect(evidence.propertyLocation).toEqual(candidate.declaration.propertyLocation)
      expect(evidence.valueLocation).toEqual(candidate.declaration.valueLocation)
      expect(evidence.provenance).toEqual(candidate.declaration.provenance)
      expect(evidence.selectorProvenance).toEqual(candidate.selector.provenance)
      expect(readFixtureLocation(fixture, evidence.propertyLocation)).toBe('color')
      expect(readFixtureLocation(fixture, evidence.valueLocation).trim()).toBe(
        index === 0 ? 'blue' : 'red',
      )
      expect(readFixtureLocation(fixture, evidence.selectorLocation)).toBe(
        index === 0 ? '#example' : '.card',
      )
    }
  })

  it('preserves source evidence across embedded and external stylesheets', async () => {
    const { fixture, target, ranking } = await analyzeContextualPriority(
      '.card { color: red; }',
      'color',
      '<link rel="stylesheet" href="./style.css"><style>.card { color: blue; }</style>',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    const declarations =
      comparison?.evidence.filter((evidence) => evidence.kind === 'declaration') ?? []

    expect(ranking.status).toBe('established')
    expect(declarations).toHaveLength(2)

    const [leading, competitor] = declarations

    if (leading?.origin !== 'stylesheet' || competitor?.origin !== 'stylesheet') {
      throw new Error('Expected stylesheet declaration evidence')
    }

    expect(leading.location.uri).toBe(fixture.documents[0]?.uri)
    expect(competitor.location.uri).toBe(fixture.documents[1]?.uri)
    expect(leading.occurrenceKey).not.toBe(competitor.occurrenceKey)
    expect(readFixtureLocation(fixture, leading.location)).toContain('color: blue')
    expect(readFixtureLocation(fixture, competitor.location)).toContain('color: red')
    expect(readFixtureLocation(fixture, leading.selectorLocation)).toBe('.card')
    expect(readFixtureLocation(fixture, competitor.selectorLocation)).toBe('.card')
  })

  it('preserves inline declaration evidence without inventing selector evidence', async () => {
    const { fixture, target, ranking } = await analyzeContextualPriority(
      '#example { color: red; }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    const inline = comparison?.evidence.find(
      (evidence) => evidence.kind === 'declaration' && evidence.origin === 'inline',
    )

    if (
      inline?.kind !== 'declaration' ||
      inline.origin !== 'inline' ||
      ranking.leading?.kind !== 'inline' ||
      !inline.propertyLocation ||
      !inline.valueLocation
    ) {
      throw new Error('Expected complete inline declaration evidence')
    }

    expect(inline.inlineStyleKey).toBe(ranking.leading.inlineStyle.key)
    expect(inline.declarationKey).toBe(ranking.leading.key)
    expect(inline.sourceKey).toBe(ranking.leading.sourceKey)
    expect(inline.location.uri).toBe(fixture.documents[0]?.uri)
    expect(readFixtureLocation(fixture, inline.location)).toBe('color: blue')
    expect(readFixtureLocation(fixture, inline.propertyLocation)).toBe('color')
    expect(readFixtureLocation(fixture, inline.valueLocation)).toBe('blue')
    expect(inline).not.toHaveProperty('selectorLocation')
    expect(inline).not.toHaveProperty('selectorProvenance')
    expect(inline).not.toHaveProperty('occurrenceKey')
  })

  it('distinguishes repeated stylesheet occurrences of the same authored declaration', async () => {
    const { target, ranking } = await analyzeContextualPriority(
      '.card { color: red; }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./style.css">',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    const declarations =
      comparison?.evidence.filter((evidence) => evidence.kind === 'declaration') ?? []

    expect(ranking.status).toBe('established')
    expect(declarations).toHaveLength(2)

    const [leading, competitor] = declarations

    if (leading?.origin !== 'stylesheet' || competitor?.origin !== 'stylesheet') {
      throw new Error('Expected repeated stylesheet occurrence evidence')
    }

    const message = formatPriority(comparison)

    expect(message).toContain('stylesheet occurrence 2')
    expect(message).toContain('stylesheet occurrence 1')
    expect(message).toContain('it occurs later in source order')

    expect(leading.sourceKey).toBe(competitor.sourceKey)
    expect(leading.declarationKey).not.toBe(competitor.declarationKey)
    expect(leading.occurrenceKey).not.toBe(competitor.occurrenceKey)
    expect(leading.location).toEqual(competitor.location)
    expect(leading.selectorLocation).toEqual(competitor.selectorLocation)
  })

  it.each([
    {
      css: '.card { color: red; } .card { color: red; }',
      position: 'rule',
    },
    {
      css: '.card { color: red; color: red; }',
      position: 'declaration',
    },
  ])('distinguishes identical declarations by authored $position', async ({ css, position }) => {
    const { target, ranking } = await analyzeContextualPriority(css)

    const explanations = explainContextualPriority(target, ranking)
    const comparison = explanations.find(({ reason }) => reason.family === 'priority')

    expect(comparison?.reason).toEqual({
      family: 'priority',
      code: 'source-order',
    })

    expect(formatPriority(comparison)).toBe(
      `For "color", "color: red" from ".card" (${position} 2) takes precedence over "color: red" from ".card" (${position} 1) because it occurs later in source order.`,
    )
  })

  it('preserves distinct authored locations for conditional selector alternatives', async () => {
    const { fixture, target, ranking } = await analyzeContextualPriority(
      '#example { color: red; } #example:hover, .card:hover { color: blue; }',
    )

    const explanations = explainContextualPriority(target, ranking)
    const comparisons = explanations.filter(
      ({ reason }) => reason.family === 'conditional-priority',
    )

    expect(comparisons).toHaveLength(2)

    const candidates = comparisons.map((comparison) =>
      comparison.evidence.find((evidence) => evidence.kind === 'declaration'),
    )

    const [first, second] = candidates

    if (first?.origin !== 'stylesheet' || second?.origin !== 'stylesheet') {
      throw new Error('Expected conditional selector evidence')
    }

    expect(first.declarationKey).toBe(second.declarationKey)
    expect(first.sourceKey).toBe(second.sourceKey)
    expect(first.occurrenceKey).toBe(second.occurrenceKey)
    expect(first.location).toEqual(second.location)
    expect(first.selectorLocation).not.toEqual(second.selectorLocation)
    expect(readFixtureLocation(fixture, first.selectorLocation)).toBe('#example:hover')
    expect(readFixtureLocation(fixture, second.selectorLocation)).toBe('.card:hover')

    const relationships = explanations.filter(
      ({ reason }) => reason.family === 'property-relationship',
    )

    expect(relationships).toHaveLength(2)

    const relationshipEvidence = relationships[1]?.evidence.find(
      (evidence) => evidence.kind === 'declaration',
    )

    expect(relationshipEvidence).toEqual(first)
  })

  it.each([
    {
      inlineStyle: 'color: blue; broken',
      omitInterpretation: false,
      uncertainCount: 1,
    },
    {
      inlineStyle: 'margin: 2px; broken',
      omitInterpretation: false,
      uncertainCount: 0,
    },
    {
      inlineStyle: 'color: blue',
      omitInterpretation: true,
      uncertainCount: 0,
    },
  ])(
    'preserves unresolved inline source evidence for $inlineStyle',
    async ({ inlineStyle, omitInterpretation, uncertainCount }) => {
      const { fixture, target, ranking } = await analyzeContextualPriority(
        '.card { color: red; }',
        'color',
        undefined,
        [],
        inlineStyle,
        omitInterpretation,
      )

      const explanations = explainContextualPriority(target, ranking)
      const summary = explanations.find(({ reason }) => reason.family === 'ranking')

      expect(ranking.status).toBe('uncertain')
      expect(summary).toMatchObject({
        reason: { family: 'ranking', code: 'uncertain' },
        parameters: {
          unresolvedInlineStyleCount: 1,
          uncertainCount,
        },
      })

      const message = formatPriority(summary)

      expect(message).toContain('some inline styles remain unresolved')
      expect(message.includes('some declaration candidates remain uncertain')).toBe(
        uncertainCount > 0,
      )

      const evidence = summary?.evidence.filter((item) => item.kind === 'inline-style') ?? []

      expect(evidence).toHaveLength(1)

      const inline = evidence[0]
      const association = ranking.unresolvedInlineStyles[0]

      if (!inline || !association) {
        throw new Error('Expected unresolved inline style evidence')
      }

      expect(inline.inlineStyleKey).toBe(association.key)
      expect(inline.location).toEqual(association.analysis.finding.location)
      expect(inline.location.uri).toBe(fixture.documents[0]?.uri)
      expect(readFixtureLocation(fixture, inline.location)).toContain(inlineStyle)
    },
  )

  it('preserves authored evidence for unsupported inline declarations', async () => {
    const { fixture, target, ranking } = await analyzeContextualPriority(
      '.card { color: red; }',
      'color',
      undefined,
      [],
      'color: revert-layer',
    )

    const explanations = explainContextualPriority(target, ranking)
    const limitation = explanations.find(
      ({ reason }) => reason.family === 'limitation' && reason.code === 'cascade-rollback',
    )

    expect(ranking.status).toBe('unsupported')
    expect(limitation).toMatchObject({
      parameters: {
        category: 'unsupported',
        candidate: { kind: 'inline' },
      },
    })

    const evidence = limitation?.evidence.find((item) => item.kind === 'declaration')

    if (evidence?.origin !== 'inline') {
      throw new Error('Expected unsupported inline declaration evidence')
    }

    expect(evidence.declarationKey).toBe(ranking.unsupported[0]?.key)
    expect(evidence.location.uri).toBe(fixture.documents[0]?.uri)
    expect(readFixtureLocation(fixture, evidence.location)).toBe('color: revert-layer')
  })
})
