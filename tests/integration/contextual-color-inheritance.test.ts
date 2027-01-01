import type { MarkupElement, SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { expectEducationalReferences } from './helpers/fixture-educational-references.js'
import { traceContextualColorInheritance } from '../../packages/core/src/contextual-color-inheritance.js'
import {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from '../../packages/core/src/contextual-explanation.js'
import { formatContextualExplanationEnglish } from '../../packages/core/src/contextual-explanation-english.js'
import { explainContextualInheritance } from '../../packages/core/src/contextual-inheritance-explanation.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
  type MarkupTarget,
} from '../../packages/core/src/markup-context.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, type FixtureProject } from './helpers/fixture-project.js'

const root = 'file:///tests/fixtures/projects/contextual-inheritance/'

function createInheritanceFixture(
  css: string,
  inlineStyle?: string,
  head = '<link rel="stylesheet" href="./style.css">',
  ancestorStyle?: string,
  additionalDocuments: readonly SourceDocument[] = [],
): FixtureProject {
  return {
    name: 'contextual-inheritance',
    documents: [
      {
        uri: root + 'index.html',
        languageId: 'html',
        content: `<!doctype html><html><head>${head}</head><body><article class="card"${ancestorStyle === undefined ? '' : ` style="${ancestorStyle}"`}><p class="description"${inlineStyle === undefined ? '' : ` style="${inlineStyle}"`}>Description</p></article></body></html>`,
      },
      {
        uri: root + 'style.css',
        languageId: 'css',
        content: css,
      },
      ...additionalDocuments,
    ],
  }
}

async function trace(
  css: string,
  inlineStyle?: string,
  transformTarget?: (target: MarkupTarget) => MarkupTarget,
) {
  return traceFixture(createInheritanceFixture(css, inlineStyle), transformTarget)
}

async function traceFixture(
  fixture: FixtureProject,
  transformTarget?: (target: MarkupTarget) => MarkupTarget,
) {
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

  const target = collectMarkupTargets(association.context).find(
    ({ element }) => element.tagName === 'p',
  )

  if (!target) {
    throw new Error('Expected markup target')
  }

  return traceContextualColorInheritance(
    transformTarget === undefined ? target : transformTarget(target),
    association,
    project.componentStyleBoundaries,
    project,
  )
}

function formatInheritance(explanation: ContextualExplanation | undefined): string {
  if (!explanation || !isContextualExplanationFamily(explanation, 'inheritance')) {
    throw new Error('Expected inheritance explanation')
  }

  return formatContextualExplanationEnglish(explanation)
}

describe('Project contextual color inheritance', () => {
  it('follows default inheritance to the nearest ancestor declaration', async () => {
    const steps = await trace('body { color: navy; }')

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'inherit'],
      ['body', 'declaration'],
    ])

    expect(steps.map(({ ranking }) => ranking.status)).toEqual(['empty', 'empty', 'established'])

    expect(steps[2]?.ranking.leading?.declaration.value.trim()).toBe('navy')

    expect(steps.map(({ reason }) => reason)).toEqual([
      'default-inheritance',
      'default-inheritance',
      'authored-declaration',
    ])

    const explanations = explainContextualInheritance(steps)

    expect(explanations.map(({ reason }) => reason)).toEqual([
      { family: 'inheritance', code: 'default-inheritance' },
      { family: 'inheritance', code: 'default-inheritance' },
      { family: 'inheritance', code: 'authored-declaration' },
    ])

    for (const explanation of explanations) {
      expectEducationalReferences(explanation, ['css.inheritance'])
    }

    expect(explanations[0]?.parameters).toEqual({
      property: 'color',
      tagName: 'p',
      ancestorTagName: 'article',
      rankingStatus: 'empty',
      kind: 'inherit',
      depth: 0,
    })

    expect(explanations.map(formatInheritance)).toEqual([
      'No applicable authored declaration for "color" was established on <p>. The property inherits from its parent <article> element.',
      'No applicable authored declaration for "color" was established on <article>. The property inherits from its parent <body> element.',
      'The established declaration "color: navy" supplies the authored value for "color" on <body>.',
    ])

    expect(Object.isFrozen(explanations)).toBe(true)

    for (const [index, explanation] of explanations.entries()) {
      const step = steps[index]

      expect(Object.isFrozen(explanation)).toBe(true)
      expect(Object.isFrozen(explanation.reason)).toBe(true)
      expect(Object.isFrozen(explanation.parameters)).toBe(true)
      expect(Object.isFrozen(explanation.evidence)).toBe(true)

      const rankingEvidence = explanation.evidence.find(
        (evidence) => evidence.kind === 'property-ranking',
      )

      expect(rankingEvidence?.ranking).toBe(step?.ranking)
      expect(Object.isFrozen(rankingEvidence)).toBe(true)

      const targetEvidence = explanation.evidence.filter((evidence) => evidence.kind === 'target')

      expect(targetEvidence[0]?.targetKey).toBe(step?.ranking.targetKey)
      expect(targetEvidence[0]?.contextKey).toBe(step?.ranking.contextKey)

      const parent = steps[index + 1]

      expect(targetEvidence).toHaveLength(parent ? 2 : 1)

      if (parent) {
        expect(targetEvidence[1]?.targetKey).toBe(parent.ranking.targetKey)
      }
    }
  })

  it.each(['inherit', 'unset', 'currentColor'])(
    'follows an established %s declaration to its ancestor source',
    async (value) => {
      const steps = await trace(
        `body { color: navy; } .card { color: purple; } .description { color: ${value}; }`,
      )

      expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
        ['p', 'inherit'],
        ['article', 'declaration'],
      ])

      expect(steps.map(({ ranking }) => ranking.status)).toEqual(['established', 'established'])

      expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe(value)
      expect(steps[1]?.ranking.leading?.declaration.value.trim()).toBe('purple')

      expect(steps[0]?.reason).toBe('explicit-inheritance')

      const explanations = explainContextualInheritance(steps)

      expect(explanations[0]?.reason).toEqual({
        family: 'inheritance',
        code: 'explicit-inheritance',
      })

      expectEducationalReferences(explanations[0], [
        'css.inheritance',
        value.trim().toLowerCase() === 'currentcolor' ? 'css.current-color' : 'css.wide-keywords',
      ])

      expect(explanations[0]?.parameters).toMatchObject({
        property: 'color',
        tagName: 'p',
        ancestorTagName: 'article',
        declaration: { property: 'color', value },
        rankingStatus: 'established',
        kind: 'inherit',
        depth: 0,
      })

      expect(formatInheritance(explanations[0])).toBe(
        `The established declaration "color: ${value}" on <p> requests inheritance of "color" from its parent <article> element.`,
      )
    },
  )

  it('stops at a direct declaration independently of ancestor importance', async () => {
    const steps = await trace('body { color: navy !important; } .description { color: red; }')

    expect(steps).toHaveLength(1)
    expect(steps[0]?.kind).toBe('declaration')
    expect(steps[0]?.ranking.status).toBe('established')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('red')
    expect(steps[0]?.ranking.lowerPriority).toEqual([])
  })

  it('uses the established inline declaration on the selected element', async () => {
    const steps = await trace(
      'body { color: navy; } .description { color: red; }',
      'color: purple;',
    )

    expect(steps).toHaveLength(1)
    expect(steps[0]?.kind).toBe('declaration')
    expect(steps[0]?.ranking.status).toBe('established')
    expect(steps[0]?.ranking.leading?.kind).toBe('inline')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('purple')
    expect(steps[0]?.ranking.lowerPriority[0]?.reason).toBe('inline-precedence')
  })

  it('follows an established inline inheritance declaration', async () => {
    const steps = await trace(
      'body { color: navy; } .description { color: red; }',
      'color: inherit;',
    )

    expect(steps.map(({ kind }) => kind)).toEqual(['inherit', 'inherit', 'declaration'])

    expect(steps[0]?.ranking.status).toBe('established')
    expect(steps[0]?.ranking.leading?.kind).toBe('inline')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('inherit')
    expect(steps[2]?.ranking.leading?.declaration.value.trim()).toBe('navy')
  })

  it('terminates inheritance at an explicit initial value', async () => {
    const steps = await trace('body { color: navy; } .description { color: initial; }')

    expect(steps).toHaveLength(1)
    expect(steps[0]?.kind).toBe('initial')
    expect(steps[0]?.ranking.status).toBe('established')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('initial')
    expect(steps[0]?.reason).toBe('explicit-initial')

    const explanations = explainContextualInheritance(steps)

    expect(explanations[0]?.reason).toEqual({
      family: 'inheritance',
      code: 'explicit-initial',
    })

    expectEducationalReferences(explanations[0], ['css.inheritance', 'css.wide-keywords'])
    expect(explanations[0]?.parameters).toMatchObject({
      kind: 'initial',
      declaration: { property: 'color', value: 'initial' },
    })

    expect(formatInheritance(explanations[0])).toBe(
      'The established declaration "color: initial" on <p> requests the initial value of "color" instead of inheriting from its parent.',
    )
  })

  it('reaches the initial value at the established document root', async () => {
    const steps = await trace('')

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'inherit'],
      ['body', 'inherit'],
      ['html', 'initial'],
    ])

    expect(steps.map(({ ranking }) => ranking.status)).toEqual(['empty', 'empty', 'empty', 'empty'])

    expect(steps.at(-1)?.ranking.leading).toBeUndefined()
    expect(steps.at(-1)?.reason).toBe('document-root-initial')

    const explanation = explainContextualInheritance(steps).at(-1)

    expect(explanation?.reason).toEqual({
      family: 'inheritance',
      code: 'document-root-initial',
    })

    expectEducationalReferences(explanation, ['css.inheritance'])
    expect(explanation?.parameters).toEqual({
      property: 'color',
      tagName: 'html',
      rankingStatus: 'empty',
      kind: 'initial',
      depth: 3,
    })
    expect(formatInheritance(explanation)).toBe(
      'Inheritance of "color" reaches the document root <html>, where the initial value applies.',
    )
    expect(explanation?.evidence.some(({ kind }) => kind === 'declaration')).toBe(false)
  })
})

describe('Contextual color inheritance declaration ownership', () => {
  it('only compares direct declarations against declarations on the selected element', async () => {
    const steps = await trace(`
      body { color: navy !important; }
      .card { color: purple !important; }
      p { color: green; }
      .description { color: red; }
    `)

    expect(steps).toHaveLength(1)

    const selected = steps[0]

    expect(selected?.target.element.tagName).toBe('p')
    expect(selected?.kind).toBe('declaration')
    expect(selected?.ranking.status).toBe('established')
    expect(selected?.ranking.leading?.declaration.value.trim()).toBe('red')
    expect(selected?.ranking.lowerPriority).toHaveLength(1)
    expect(selected?.ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('green')
    expect(selected?.ranking.lowerPriority[0]?.reason).toBe('specificity')
  })

  it('preserves independent declaration competition during explicit inheritance', async () => {
    const steps = await trace(`
      body { color: navy !important; }
      article { color: green; }
      .card { color: purple; }
      p { color: red; }
      .description { color: inherit; }
    `)

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'declaration'],
    ])

    const [selected, ancestor] = steps

    expect(selected?.ranking.status).toBe('established')
    expect(selected?.ranking.leading?.declaration.value.trim()).toBe('inherit')
    expect(selected?.ranking.lowerPriority).toHaveLength(1)
    expect(selected?.ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('red')
    expect(selected?.ranking.lowerPriority[0]?.reason).toBe('specificity')

    expect(ancestor?.ranking.status).toBe('established')
    expect(ancestor?.ranking.leading?.declaration.value.trim()).toBe('purple')
    expect(ancestor?.ranking.lowerPriority).toHaveLength(1)
    expect(ancestor?.ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('green')
    expect(ancestor?.ranking.lowerPriority[0]?.reason).toBe('specificity')

    expect(selected?.ranking.contextKey).toBe(ancestor?.ranking.contextKey)
    expect(selected?.ranking.targetKey).not.toBe(ancestor?.ranking.targetKey)
  })

  it('inherits from the nearest declaration independently of distant ancestor importance', async () => {
    const steps = await trace(`
      body { color: navy !important; }
      .card { color: purple; }
    `)

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'declaration'],
    ])

    expect(steps[0]?.ranking.status).toBe('empty')
    expect(steps[0]?.ranking.leading).toBeUndefined()
    expect(steps[0]?.ranking.lowerPriority).toEqual([])

    expect(steps[1]?.ranking.status).toBe('established')
    expect(steps[1]?.ranking.leading?.declaration.value.trim()).toBe('purple')
    expect(steps[1]?.ranking.leading?.declaration.important).toBe(false)
    expect(steps[1]?.ranking.lowerPriority).toEqual([])
  })
})

describe('Contextual color inheritance conditional evidence', () => {
  it('preserves uncertainty when a conditional local declaration could override inheritance', async () => {
    const steps = await trace(`
      .card { color: navy; }
      .description { color: inherit; }
      .description:hover { color: red; }
    `)

    expect(steps).toHaveLength(1)
    expect(steps[0]?.target.element.tagName).toBe('p')
    expect(steps[0]?.kind).toBe('unresolved')
    expect(steps[0]?.ranking.status).toBe('conditional')
    expect(steps[0]?.ranking.orderEstablished).toBe(true)
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('inherit')
    expect(steps[0]?.ranking.conditional).toHaveLength(1)
    expect(steps[0]?.ranking.conditional[0]?.declaration.value.trim()).toBe('red')
    expect(steps[0]?.reason).toBe('unresolved-ranking')

    const explanation = explainContextualInheritance(steps)[0]

    expect(explanation?.reason).toEqual({
      family: 'inheritance',
      code: 'unresolved-ranking',
    })
    expect(explanation?.parameters).toMatchObject({
      rankingStatus: 'conditional',
      kind: 'unresolved',
    })

    expect(formatInheritance(explanation)).toBe(
      'Inheritance of "color" on <p> cannot be fully established because declaration priority depends on unresolved conditions.',
    )
  })

  it.each(['.card:hover { color: green; }', '@media print { .card { color: green; } }'])(
    'preserves conditional ancestor competition from %s',
    async (conditionalRule) => {
      const steps = await trace(`
      body { color: navy; }
      .card { color: purple; }
      ${conditionalRule}
    `)

      expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
        ['p', 'inherit'],
        ['article', 'unresolved'],
      ])

      expect(steps[0]?.ranking.status).toBe('empty')
      expect(steps[0]?.ranking.leading).toBeUndefined()

      const ranking = steps[1]?.ranking

      expect(ranking?.status).toBe('conditional')
      expect(ranking?.orderEstablished).toBe(true)
      expect(ranking?.leading?.declaration.value.trim()).toBe('purple')
      expect(ranking?.conditional).toHaveLength(1)
      expect(ranking?.conditional[0]?.declaration.value.trim()).toBe('green')
      expect(ranking?.lowerPriority).toEqual([])
    },
  )

  it('does not assume default inheritance through a conditional-only ancestor', async () => {
    const steps = await trace(`
      body { color: navy; }
      .card:hover { color: green; }
    `)

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'unresolved'],
    ])

    expect(steps[0]?.ranking.status).toBe('empty')
    expect(steps[1]?.ranking.status).toBe('conditional')
    expect(steps[1]?.ranking.orderEstablished).toBe(true)
    expect(steps[1]?.ranking.leading).toBeUndefined()
    expect(steps[1]?.ranking.conditional).toHaveLength(1)
    expect(steps[1]?.ranking.conditional[0]?.declaration.value.trim()).toBe('green')
  })

  it('preserves an inherited source against a weaker conditional competitor', async () => {
    const steps = await trace(`
      body { color: navy; }
      .card { color: purple !important; }
      .card:hover { color: green; }
    `)

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'declaration'],
    ])

    expect(steps[0]?.ranking.status).toBe('empty')
    expect(steps[1]?.ranking.status).toBe('established')
    expect(steps[1]?.ranking.leading?.declaration.value.trim()).toBe('purple')
    expect(steps[1]?.ranking.leading?.declaration.important).toBe(true)
    expect(steps[1]?.ranking.conditional).toHaveLength(1)
    expect(steps[1]?.ranking.conditional[0]?.declaration.value.trim()).toBe('green')
    expect(steps[1]?.ranking.lowerPriority).toEqual([])
  })

  it('preserves a direct declaration independently of conditional ancestry', async () => {
    const steps = await trace(`
      .card { color: purple; }
      .card:hover { color: green !important; }
      .description { color: red; }
    `)

    expect(steps).toHaveLength(1)
    expect(steps[0]?.target.element.tagName).toBe('p')
    expect(steps[0]?.kind).toBe('declaration')
    expect(steps[0]?.ranking.status).toBe('established')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('red')
    expect(steps[0]?.ranking.conditional).toEqual([])
    expect(steps[0]?.ranking.lowerPriority).toEqual([])
  })
})

describe('Contextual color inheritance property-value limitations', () => {
  it.each(['var(--ink)', 'var(--ink, red)'])(
    'preserves established local priority without resolving %s',
    async (value) => {
      const steps = await trace(`
        .card { color: navy; }
        p { color: green; }
        .description { color: ${value}; }
      `)

      expect(steps).toHaveLength(1)

      const selected = steps[0]

      expect(selected?.target.element.tagName).toBe('p')
      expect(selected?.kind).toBe('unresolved')
      expect(selected?.ranking.status).toBe('established')
      expect(selected?.ranking.orderEstablished).toBe(true)
      expect(selected?.ranking.leading?.declaration.value.trim()).toBe(value)
      expect(selected?.ranking.leading?.priorityLimitations).toEqual([])
      expect(selected?.ranking.lowerPriority).toHaveLength(1)
      expect(selected?.ranking.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('green')
      expect(selected?.ranking.lowerPriority[0]?.reason).toBe('specificity')
    },
  )

  it.each([
    {
      value: 'var(--ink)',
      status: 'established',
      valueEvidence: 'unresolved',
      limitations: [],
      message:
        'The established declaration "color: var(--ink)" on <article> has a value that cannot be resolved by the current analysis.',
    },
    {
      value: 'env(ink)',
      status: 'unsupported',
      valueEvidence: 'grammar-mismatch',
      limitations: ['grammar-mismatch'],
      message:
        'Inheritance of "color" on <article> cannot be fully established with the currently supported declaration priority analysis.',
    },
  ])(
    'does not inherit through an unresolved ancestor value $value',
    async ({ value, status, valueEvidence, limitations, message }) => {
      const steps = await trace(`
      body { color: navy; }
      .card { color: ${value}; }
    `)

      expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
        ['p', 'inherit'],
        ['article', 'unresolved'],
      ])

      expect(steps[0]?.ranking.status).toBe('empty')
      expect(steps[0]?.ranking.leading).toBeUndefined()

      const ranking = steps[1]?.ranking

      if (!ranking) {
        throw new Error('Expected ancestor declaration ranking')
      }

      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.status).toBe(status)
      expect(ranking.lowerPriority).toEqual([])

      const candidate = status === 'established' ? ranking.leading : ranking.unsupported[0]

      if (status === 'established') {
        expect(ranking.unsupported).toEqual([])
      } else {
        expect(ranking.leading).toBeUndefined()
        expect(ranking.unsupported).toHaveLength(1)
      }

      expect(candidate?.declaration.property).toBe('color')
      expect(candidate?.declaration.value.trim()).toBe(value)
      expect(candidate?.declaration.valueEvidence).toBe(valueEvidence)
      expect(candidate?.declaration.location.uri).toBe(root + 'style.css')
      expect(candidate?.priorityLimitations).toEqual(limitations)

      const reason = status === 'established' ? 'unresolved-value' : 'unresolved-ranking'

      expect(steps[1]?.reason).toBe(reason)

      const explanation = explainContextualInheritance(steps)[1]

      expect(explanation?.reason).toEqual({
        family: 'inheritance',
        code: reason,
      })
      expect(explanation?.parameters).toMatchObject({
        rankingStatus: status,
        kind: 'unresolved',
        tagName: 'article',
        depth: 1,
      })

      expect(formatInheritance(explanation)).toBe(message)
    },
  )

  it('preserves typed attribute declaration evidence without assuming complete stylesheet ordering', async () => {
    const value = 'attr(data-color type(<color>))'
    const fixture = createInheritanceFixture(`
      body { color: navy; }
      .card { color: ${value}; }
    `)

    const steps = await traceFixture(fixture)

    expect(steps).toHaveLength(1)
    expect(steps[0]?.target.element.tagName).toBe('p')
    expect(steps[0]?.kind).toBe('unresolved')

    const ranking = steps[0]?.ranking

    expect(ranking?.status).toBe('uncertain')
    expect(ranking?.orderEstablished).toBe(false)
    expect(ranking?.leading).toBeUndefined()
    expect(ranking?.lowerPriority).toEqual([])
    expect(ranking?.conditional).toEqual([])
    expect(ranking?.uncertain).toEqual([])
    expect(ranking?.unsupported).toEqual([])
    expect(ranking?.excluded).toHaveLength(2)
    expect(steps[0]?.reason).toBe('unresolved-ranking')

    const explanation = explainContextualInheritance(steps)[0]

    expect(explanation?.reason).toEqual({
      family: 'inheritance',
      code: 'unresolved-ranking',
    })
    expect(explanation?.parameters).toMatchObject({
      rankingStatus: 'uncertain',
      kind: 'unresolved',
    })

    expect(formatInheritance(explanation)).toBe(
      'Inheritance of "color" on <p> cannot be fully established because its declaration ranking is unresolved.',
    )

    const candidate = ranking?.excluded.find(
      ({ declaration }) => declaration.value.trim() === value,
    )

    if (!candidate || candidate.kind !== 'stylesheet') {
      throw new Error('Expected preserved typed attribute declaration')
    }

    expect(candidate.selector.text).toBe('.card')
    expect(candidate.applicability.outcome).toBe('no-match')
    expect(candidate.propertyRelationship).toBe('direct')
    expect(candidate.priorityLimitations).toEqual([])
    expect(candidate.declaration.property).toBe('color')
    expect(candidate.declaration.valueEvidence).toBe('unresolved')
    expect(candidate.declaration.provenance.kind).toBe('authored')
    expect(candidate.declaration.location.uri).toBe(root + 'style.css')
    expect(readFixtureLocation(fixture, candidate.declaration.location)).toBe(`color: ${value}`)
  })

  it.each([
    {
      declaration: 'color: revert;',
      property: 'color',
      value: 'revert',
      relationship: 'direct',
      limitations: ['cascade-rollback'],
    },
    {
      declaration: 'color: revert-layer;',
      property: 'color',
      value: 'revert-layer',
      relationship: 'direct',
      limitations: ['cascade-rollback'],
    },
    {
      declaration: 'color: not-a-color;',
      property: 'color',
      value: 'not-a-color',
      relationship: 'direct',
      limitations: ['grammar-mismatch'],
    },
    {
      declaration: 'all: initial;',
      property: 'all',
      value: 'initial',
      relationship: 'overlapping',
      limitations: ['property-overlap'],
    },
  ])(
    'preserves ancestor priority limitations for $declaration',
    async ({ declaration, property, value, relationship, limitations }) => {
      const steps = await trace(`
      body { color: navy; }
      .card { ${declaration} }
    `)

      expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
        ['p', 'inherit'],
        ['article', 'unresolved'],
      ])

      expect(steps[0]?.ranking.status).toBe('empty')
      expect(steps[0]?.ranking.leading).toBeUndefined()

      const ranking = steps[1]?.ranking

      expect(ranking?.status).toBe('unsupported')
      expect(ranking?.orderEstablished).toBe(true)
      expect(ranking?.leading).toBeUndefined()
      expect(ranking?.lowerPriority).toEqual([])
      expect(ranking?.unsupported).toHaveLength(1)

      const candidate = ranking?.unsupported[0]

      expect(candidate?.declaration.property).toBe(property)
      expect(candidate?.declaration.value.trim()).toBe(value)
      expect(candidate?.declaration.location.uri).toBe(root + 'style.css')
      expect(candidate?.propertyRelationship).toBe(relationship)
      expect(candidate?.priorityLimitations).toEqual(limitations)
    },
  )

  it('preserves an unresolved ancestor inline value', async () => {
    const fixture = createInheritanceFixture(
      'body { color: navy; }',
      undefined,
      undefined,
      'color: var(--ink);',
    )

    const steps = await traceFixture(fixture)

    expect(steps.map(({ target, kind }) => [target.element.tagName, kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'unresolved'],
    ])

    expect(steps[0]?.ranking.status).toBe('empty')
    expect(steps[1]?.ranking.status).toBe('established')

    const candidate = steps[1]?.ranking.leading

    expect(candidate?.kind).toBe('inline')
    expect(candidate?.declaration.value.trim()).toBe('var(--ink)')
    expect(candidate?.priorityLimitations).toEqual([])
    expect(candidate?.declaration.location.uri).toBe(root + 'index.html')
  })

  it.each(['color: var(--ink);', 'color: revert-layer;', 'all: initial;'])(
    'preserves a direct declaration independently of ancestor limitations in %s',
    async (declaration) => {
      const steps = await trace(`
        .card { ${declaration} }
        .description { color: red; }
      `)

      expect(steps).toHaveLength(1)
      expect(steps[0]?.target.element.tagName).toBe('p')
      expect(steps[0]?.kind).toBe('declaration')
      expect(steps[0]?.ranking.status).toBe('established')
      expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('red')
      expect(steps[0]?.ranking.leading?.priorityLimitations).toEqual([])
      expect(steps[0]?.ranking.unsupported).toEqual([])
      expect(steps[0]?.ranking.lowerPriority).toEqual([])
    },
  )
})

describe('Contextual color inheritance structural evidence', () => {
  it('does not infer an unavailable parent outside the supplied target path', async () => {
    const steps = await trace('body { color: navy; }', undefined, (target) => ({
      ...target,
      context: {
        ...target.context,
        elements: Object.freeze([target.element]),
      },
      path: Object.freeze([target.element]),
    }))

    expect(steps).toHaveLength(1)

    const step = steps[0]

    expect(step?.target.element.tagName).toBe('p')
    expect(step?.ranking.status).toBe('empty')
    expect(step?.ranking.orderEstablished).toBe(true)
    expect(step?.kind).toBe('unresolved')
    expect(step?.reason).toBe('parent-unavailable')
    expect(Object.isFrozen(step)).toBe(true)

    const explanations = explainContextualInheritance(steps)

    expect(explanations).toHaveLength(1)

    const explanation = explanations[0]

    expect(explanation?.reason).toEqual({
      family: 'inheritance',
      code: 'parent-unavailable',
    })

    expectEducationalReferences(explanation, [])

    expect(explanation?.parameters).toEqual({
      property: 'color',
      tagName: 'p',
      rankingStatus: 'empty',
      kind: 'unresolved',
      depth: 0,
    })

    expect(formatInheritance(explanation)).toBe(
      'Inheritance of "color" on <p> cannot be followed because its parent element is unavailable to the analysis.',
    )

    expect(explanation?.evidence.map(({ kind }) => kind)).toEqual(['target', 'property-ranking'])

    const rankingEvidence = explanation?.evidence.find(
      (evidence) => evidence.kind === 'property-ranking',
    )

    expect(rankingEvidence?.ranking).toBe(step?.ranking)
  })

  it('preserves established relationships throughout the inheritance path', async () => {
    const steps = await trace('body { color: navy; }')

    expect(steps).toHaveLength(3)

    for (const [index, step] of steps.entries()) {
      expect(step.target.path.at(-1)).toBe(step.target.element)

      const ancestor = steps[index + 1]

      if (ancestor) {
        expect(ancestor.target.context).toBe(step.target.context)
        expect(ancestor.target.path).toEqual(step.target.path.slice(0, -1))
        expect(ancestor.target.element.children).toContain(step.target.element)
      }
    }
  })

  it.each([
    {
      css: 'body { color: navy; }',
      boundary: 'p',
      expected: [['p', 'unresolved', 'empty']],
      value: undefined,
    },
    {
      css: 'body { color: navy; } .description { color: red; }',
      boundary: 'p',
      expected: [['p', 'declaration', 'established']],
      value: 'red',
    },
    {
      css: 'body { color: navy; } .card { color: purple; }',
      boundary: 'article',
      expected: [
        ['p', 'inherit', 'empty'],
        ['article', 'declaration', 'established'],
      ],
      value: 'purple',
    },
    {
      css: 'body { color: navy; }',
      boundary: 'article',
      expected: [
        ['p', 'inherit', 'empty'],
        ['article', 'unresolved', 'empty'],
      ],
      value: undefined,
    },
    {
      css: 'body { color: navy; } .card { color: inherit; }',
      boundary: 'article',
      expected: [
        ['p', 'inherit', 'empty'],
        ['article', 'unresolved', 'established'],
      ],
      value: 'inherit',
    },
    {
      css: 'body { color: navy; } .card { color: initial; }',
      boundary: 'article',
      expected: [
        ['p', 'inherit', 'empty'],
        ['article', 'initial', 'established'],
      ],
      value: 'initial',
    },
  ])(
    'preserves local ranking for uncertain $boundary ancestry with $css',
    async ({ css, boundary, expected, value }) => {
      const steps = await trace(css, undefined, (target) => {
        let replacement: MarkupElement = target.element

        if (replacement.tagName === boundary) {
          if (!replacement.structuralEvidence) {
            throw new Error('Expected selected element structural evidence')
          }

          replacement = {
            ...replacement,
            structuralEvidence: {
              ...replacement.structuralEvidence,
              parent: 'unknown',
            },
          }
        }

        const element = replacement
        const path: MarkupElement[] = [replacement]

        for (const ancestor of target.path.slice(0, -1).toReversed()) {
          const originalChild = target.path[target.path.indexOf(ancestor) + 1]

          replacement = {
            ...ancestor,
            children: ancestor.children.map((child) =>
              child === originalChild ? replacement : child,
            ),
          }

          if (ancestor.tagName === boundary) {
            if (!ancestor.structuralEvidence) {
              throw new Error('Expected ancestor structural evidence')
            }

            replacement = {
              ...replacement,
              structuralEvidence: {
                ...ancestor.structuralEvidence,
                parent: 'unknown',
              },
            }
          }

          path.unshift(replacement)
        }

        return {
          context: {
            ...target.context,
            elements: target.context.elements.map((root) =>
              root === target.path[0] ? replacement : root,
            ),
          },
          element,
          path,
        }
      })

      expect(
        steps.map(({ target, kind, ranking }) => [target.element.tagName, kind, ranking.status]),
      ).toEqual(expected)

      const path = steps[0]?.target.path

      expect(path?.find(({ tagName }) => tagName === boundary)?.structuralEvidence?.parent).toBe(
        'unknown',
      )

      expect(
        path?.find(({ tagName }) => tagName === (boundary === 'p' ? 'article' : 'p'))
          ?.structuralEvidence?.parent,
      ).toBe('established')

      expect(steps.every(({ ranking }) => ranking.orderEstablished)).toBe(true)

      expect(steps.at(-1)?.ranking.leading?.declaration.value.trim()).toBe(value)

      const terminal = steps.at(-1)

      if (terminal?.kind === 'unresolved') {
        expect(terminal.reason).toBe('parent-uncertain')

        const explanation = explainContextualInheritance(steps).at(-1)

        expect(explanation?.reason).toEqual({
          family: 'inheritance',
          code: 'parent-uncertain',
        })
        expect(explanation?.parameters).not.toHaveProperty('ancestorTagName')

        expect(formatInheritance(explanation)).toBe(
          `Inheritance of "color" on <${terminal.target.element.tagName}> cannot be followed because its parent relationship is uncertain.`,
        )
      }
    },
  )
})

describe('Contextual color inheritance source locations', () => {
  it.each([
    {
      source: 'external',
      fixture: createInheritanceFixture('.card { color: navy; }'),
      filename: 'style.css',
    },
    {
      source: 'imported',
      fixture: createInheritanceFixture('@import "./base.css";', undefined, undefined, undefined, [
        {
          uri: root + 'base.css',
          languageId: 'css',
          content: '.card { color: navy; }',
        },
      ]),
      filename: 'base.css',
    },
    {
      source: 'embedded',
      fixture: createInheritanceFixture('', undefined, '<style>.card { color: navy; }</style>'),
      filename: 'index.html',
    },
  ])(
    'preserves ancestor and $source stylesheet source locations',
    async ({ fixture, filename }) => {
      const steps = await traceFixture(fixture)

      expect(steps.map(({ kind }) => kind)).toEqual(['inherit', 'declaration'])

      const selected = steps[0]?.target.element
      const ancestor = steps[1]?.target.element
      const candidate = steps[1]?.ranking.leading

      if (
        selected?.origin !== 'authored' ||
        ancestor?.origin !== 'authored' ||
        !ancestor.startTagLocation ||
        candidate?.kind !== 'stylesheet'
      ) {
        throw new Error('Expected authored inheritance source evidence')
      }

      expect(steps[1]?.ranking.status).toBe('established')
      expect(selected.location.uri).toBe(root + 'index.html')
      expect(ancestor.location.uri).toBe(root + 'index.html')
      expect(readFixtureLocation(fixture, selected.location)).toBe(
        '<p class="description">Description</p>',
      )
      expect(readFixtureLocation(fixture, ancestor.location)).toBe(
        '<article class="card"><p class="description">Description</p></article>',
      )
      expect(readFixtureLocation(fixture, ancestor.startTagLocation)).toBe('<article class="card">')

      const declaration = candidate.declaration

      if (!declaration.propertyLocation || !declaration.valueLocation) {
        throw new Error('Expected authored declaration ranges')
      }

      expect(declaration.provenance.kind).toBe('authored')
      expect(declaration.location.uri).toBe(root + filename)
      expect(declaration.propertyLocation.uri).toBe(root + filename)
      expect(declaration.valueLocation.uri).toBe(root + filename)
      expect(readFixtureLocation(fixture, declaration.location)).toBe('color: navy')
      expect(readFixtureLocation(fixture, declaration.propertyLocation)).toBe('color')
      expect(readFixtureLocation(fixture, declaration.valueLocation)).toBe('navy')

      const explanation = explainContextualInheritance(steps)[1]
      const evidence = explanation?.evidence.find((evidence) => evidence.kind === 'declaration')

      expect(evidence?.declarationKey).toBe(candidate.key)
      expect(evidence?.sourceKey).toBe(candidate.sourceKey)
      expect(evidence?.location).toBe(declaration.location)
      expect(evidence?.propertyLocation).toBe(declaration.propertyLocation)
      expect(evidence?.valueLocation).toBe(declaration.valueLocation)
    },
  )

  it('preserves the authored ancestor inline declaration and encoded value', async () => {
    const fixture = createInheritanceFixture('', undefined, undefined, 'color: &#110;avy;')

    const steps = await traceFixture(fixture)

    expect(steps.map(({ kind }) => kind)).toEqual(['inherit', 'declaration'])

    const ancestor = steps[1]?.target.element
    const candidate = steps[1]?.ranking.leading

    if (
      ancestor?.origin !== 'authored' ||
      !ancestor.startTagLocation ||
      candidate?.kind !== 'inline'
    ) {
      throw new Error('Expected authored ancestor inline style')
    }

    expect(steps[1]?.ranking.status).toBe('established')
    expect(ancestor.location.uri).toBe(root + 'index.html')
    expect(readFixtureLocation(fixture, ancestor.startTagLocation)).toBe(
      '<article class="card" style="color: &#110;avy;">',
    )

    const declaration = candidate.declaration

    if (!declaration.propertyLocation || !declaration.valueLocation) {
      throw new Error('Expected authored inline declaration ranges')
    }

    expect(declaration.value.trim()).toBe('navy')
    expect(declaration.provenance.kind).toBe('authored')
    expect(declaration.location.uri).toBe(root + 'index.html')
    expect(declaration.propertyLocation.uri).toBe(root + 'index.html')
    expect(declaration.valueLocation.uri).toBe(root + 'index.html')
    expect(readFixtureLocation(fixture, declaration.location)).toBe('color: &#110;avy')
    expect(readFixtureLocation(fixture, declaration.propertyLocation)).toBe('color')
    expect(readFixtureLocation(fixture, declaration.valueLocation)).toBe('&#110;avy')

    const explanation = explainContextualInheritance(steps)[1]
    const evidence = explanation?.evidence.find((evidence) => evidence.kind === 'declaration')

    expect(evidence).toMatchObject({
      origin: 'inline',
      inlineStyleKey: candidate.inlineStyle.key,
      declarationKey: candidate.key,
      sourceKey: candidate.sourceKey,
    })
    expect(evidence?.valueLocation).toBe(declaration.valueLocation)
  })

  it('preserves explicit inheritance and ancestor declaration locations independently', async () => {
    const fixture = createInheritanceFixture('.card { color: navy; }', 'color: inherit;')

    const steps = await traceFixture(fixture)

    expect(steps.map(({ kind }) => kind)).toEqual(['inherit', 'declaration'])
    expect(steps.map(({ ranking }) => ranking.status)).toEqual(['established', 'established'])

    const local = steps[0]?.ranking.leading
    const inherited = steps[1]?.ranking.leading

    if (local?.kind !== 'inline' || inherited?.kind !== 'stylesheet') {
      throw new Error('Expected distinct local and ancestor declarations')
    }

    expect(local.sourceKey).not.toBe(inherited.sourceKey)
    expect(local.declaration.location.uri).toBe(root + 'index.html')
    expect(inherited.declaration.location.uri).toBe(root + 'style.css')
    expect(readFixtureLocation(fixture, local.declaration.location)).toBe('color: inherit')
    expect(readFixtureLocation(fixture, inherited.declaration.location)).toBe('color: navy')
  })

  it('does not fabricate a declaration source for the default initial value', async () => {
    const fixture = createInheritanceFixture('')
    const steps = await traceFixture(fixture)

    expect(steps.map(({ kind }) => kind)).toEqual(['inherit', 'inherit', 'inherit', 'initial'])

    const initial = steps.at(-1)

    if (initial?.target.element.origin !== 'authored') {
      throw new Error('Expected authored document root')
    }

    expect(initial.target.element.tagName).toBe('html')
    expect(initial.target.element.location.uri).toBe(root + 'index.html')
    expect(initial.ranking.status).toBe('empty')

    for (const step of steps) {
      expect(step.ranking.leading).toBeUndefined()
    }
  })
})
