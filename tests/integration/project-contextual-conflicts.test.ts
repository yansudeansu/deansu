import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { expectEducationalReferences } from './helpers/fixture-educational-references.js'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
} from '../../packages/core/src/index.js'
import { analyzeProjectContextualConflicts } from '../../packages/core/src/project-contextual-analysis.js'
import { explainContextualConflict } from '../../packages/core/src/contextual-conflict-explanation.js'

const stylesheet: SourceDocument = {
  uri: 'file:///shared.css',
  languageId: 'css',
  content: '.card { color: red; } .card { color: blue; }',
}

function createMarkup(name: string, className: string, linked = true): SourceDocument {
  return {
    uri: `file:///${name}.html`,
    languageId: 'html',
    content: `<!doctype html>
<html>
<head>${linked ? '<link rel="stylesheet" href="./shared.css">' : ''}</head>
<body><div class="${className}">Card</div></body>
</html>`,
  }
}

function createFixture(authoredStylesheet = stylesheet) {
  const first = createMarkup('first', 'card')
  const second = createMarkup('second', 'panel')
  const unrelated = createMarkup('unrelated', 'card', false)

  const provider = createSourceDocumentIndex()

  for (const document of [first, second, unrelated, authoredStylesheet]) {
    provider.register(document)
  }

  const analyzer = createProjectAnalyzer({
    registry: createAdapterRegistry([
      htmlAdapter,
      createCssAdapter({ includeSelectorPatterns: true }),
    ]),
    provider,
    resolveSpecifier: (specifier) =>
      specifier === './shared.css'
        ? { kind: 'resolved', uri: authoredStylesheet.uri }
        : { kind: 'unsupported' },
  })

  async function analyze() {
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    return update.result
  }

  return {
    provider,
    analyze,
    first,
    second,
    unrelated,
  }
}

type ContextualResults = ReturnType<typeof analyzeProjectContextualConflicts>

function findContext(results: ContextualResults, uri: string) {
  const result = results.find(({ association }) => association.context.documentUri === uri)

  if (result === undefined) {
    throw new Error(`Missing markup context: ${uri}`)
  }

  return result
}

function establishedCount(results: ContextualResults, uri: string): number {
  return findContext(results, uri).conflicts.filter(({ outcome }) => outcome === 'established')
    .length
}

describe('Project contextual conflicts', () => {
  it('evaluates a shared stylesheet independently per document', async () => {
    const { analyze, first, second } = createFixture()
    const project = await analyze()

    expect(project.status).toBe('complete')
    expect(project.externalStyles).toHaveLength(2)
    expect(project.resourceRelationships.map(({ target }) => target.kind)).toEqual([
      'resolved',
      'resolved',
    ])

    const results = analyzeProjectContextualConflicts(project)

    expect(establishedCount(results, first.uri)).toBe(1)
    expect(establishedCount(results, second.uri)).toBe(0)

    const firstContext = findContext(results, first.uri)
    const secondContext = findContext(results, second.uri)

    expect(firstContext.association.contextKey).not.toBe(secondContext.association.contextKey)

    expect(firstContext.association.occurrences).toHaveLength(1)
    expect(secondContext.association.occurrences).toHaveLength(1)

    expect(firstContext.association.occurrences[0]?.key).not.toBe(
      secondContext.association.occurrences[0]?.key,
    )

    expect(secondContext.conflicts.length).toBeGreaterThan(0)
    expect(secondContext.conflicts.every(({ outcome }) => outcome === 'excluded')).toBe(true)

    for (const conflict of secondContext.conflicts) {
      const explanation = explainContextualConflict(conflict)

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: 'excluded',
      })

      expectEducationalReferences(explanation, [])
      expect(explanation.parameters).toMatchObject({
        reason: 'candidate-applicability',
        first: { applicability: 'no-match' },
        second: { applicability: 'no-match' },
      })
    }
  })

  it('does not associate an unlinked stylesheet with another document', async () => {
    const { analyze, unrelated } = createFixture()
    const results = analyzeProjectContextualConflicts(await analyze())
    const context = findContext(results, unrelated.uri)

    expect(context.association.occurrences).toEqual([])
    expect(context.conflicts).toEqual([])
  })

  it('preserves original declaration source locations', async () => {
    const { analyze, first } = createFixture()
    const results = analyzeProjectContextualConflicts(await analyze())

    const conflict = findContext(results, first.uri).conflicts.find(
      ({ outcome }) => outcome === 'established',
    )

    expect(conflict).toBeDefined()

    if (conflict === undefined) {
      throw new Error('Expected established conflict')
    }

    const explanation = explainContextualConflict(conflict)

    expect(explanation.reason).toEqual({
      family: 'conflict',
      code: 'established',
    })

    expectEducationalReferences(explanation, ['css.cascade'])
    expect(explanation.parameters).toEqual({
      tagName: 'div',
      first: {
        selector: { text: '.card', specificity: [0, 1, 0] },
        declaration: expect.objectContaining({
          property: 'color',
          value: 'red',
          important: false,
        }),
        applicability: 'match',
      },
      second: {
        selector: { text: '.card', specificity: [0, 1, 0] },
        declaration: expect.objectContaining({
          property: 'color',
          value: 'blue',
          important: false,
        }),
        applicability: 'match',
      },
      overlappingProperties: ['color'],
      reason: 'candidate-applicability',
    })
    expect(explanation.evidence).toEqual([
      expect.objectContaining({
        kind: 'target',
        contextKey: conflict.contextKey,
        targetKey: conflict.targetKey,
      }),
      { kind: 'conflict', conflict },
    ])

    const evidence = explanation.evidence.find((evidence) => evidence.kind === 'conflict')

    expect(evidence?.conflict).toBe(conflict)
    expect(Object.isFrozen(explanation)).toBe(true)
    expect(Object.isFrozen(explanation.parameters)).toBe(true)
    expect(Object.isFrozen(explanation.evidence)).toBe(true)

    for (const { candidate } of [conflict.first, conflict.second]) {
      const { location } = candidate.declaration

      expect(location.uri).toBe(stylesheet.uri)

      expect(
        stylesheet.content.slice(location.range.start.offset, location.range.end.offset),
      ).toContain('color:')
    }
  })

  it('updates contextual findings after markup-only changes', async () => {
    const { analyze, provider, first, second } = createFixture()

    const before = await analyze()
    const previous = analyzeProjectContextualConflicts(before)

    provider.register(createMarkup('first', 'panel'))
    provider.register(createMarkup('second', 'card'))

    const after = await analyze()
    const current = analyzeProjectContextualConflicts(after)

    expect(establishedCount(previous, first.uri)).toBe(1)
    expect(establishedCount(previous, second.uri)).toBe(0)
    expect(establishedCount(current, first.uri)).toBe(0)
    expect(establishedCount(current, second.uri)).toBe(1)

    expect(after.documents.find(({ document }) => document.uri === stylesheet.uri)).toBe(
      before.documents.find(({ document }) => document.uri === stylesheet.uri),
    )

    expect(analyzeProjectContextualConflicts(before)).toEqual(previous)
  })

  it('updates contextual findings after stylesheet changes', async () => {
    const { analyze, provider, first, second } = createFixture()

    const previous = analyzeProjectContextualConflicts(await analyze())

    provider.register({
      ...stylesheet,
      content: '.panel { color: red; } .panel { color: blue; }',
    })

    const current = analyzeProjectContextualConflicts(await analyze())

    expect(establishedCount(previous, first.uri)).toBe(1)
    expect(establishedCount(current, first.uri)).toBe(0)
    expect(establishedCount(current, second.uri)).toBe(1)
  })

  it('removes stale occurrences when a stylesheet is removed', async () => {
    const { analyze, provider, first } = createFixture()

    const previous = analyzeProjectContextualConflicts(await analyze())

    provider.remove(stylesheet.uri)

    const current = analyzeProjectContextualConflicts(await analyze())
    const context = findContext(current, first.uri)

    expect(context.association.occurrences).toEqual([])
    expect(context.conflicts).toEqual([])
    expect(context.association.order.status).not.toBe('complete')
    expect(establishedCount(previous, first.uri)).toBe(1)
  })

  it('restores contextual findings when a stylesheet returns', async () => {
    const { analyze, provider, first } = createFixture()

    await analyze()
    provider.remove(stylesheet.uri)
    await analyze()
    provider.register(stylesheet)

    const results = analyzeProjectContextualConflicts(await analyze())

    expect(establishedCount(results, first.uri)).toBe(1)
  })

  it('removes deleted markup contexts', async () => {
    const { analyze, provider, first, second } = createFixture()

    await analyze()
    provider.remove(first.uri)

    const results = analyzeProjectContextualConflicts(await analyze())

    expect(results.some(({ association }) => association.context.documentUri === first.uri)).toBe(
      false,
    )

    expect(findContext(results, second.uri)).toBeDefined()
  })

  it('preserves existing source-level findings', async () => {
    const { analyze } = createFixture()
    const project = await analyze()

    const original = JSON.stringify(project.findings)
    const contextual = JSON.stringify(project.contextualFindings)

    analyzeProjectContextualConflicts(project)

    expect(JSON.stringify(project.findings)).toBe(original)
    expect(JSON.stringify(project.contextualFindings)).toBe(contextual)
  })
})

describe('External template contextual conflicts', () => {
  const root = 'file:///tests/fixtures/projects/contextual-external/'
  const template: SourceDocument = {
    uri: `${root}shared.html`,
    languageId: 'html',
    content: '<article class="card">Card</article>',
  }

  const firstStyle: SourceDocument = {
    uri: `${root}first.css`,
    languageId: 'css',
    content: '.card { color: red; } .card { color: blue; }',
  }

  const secondStyle: SourceDocument = {
    uri: `${root}second.css`,
    languageId: 'css',
    content: '.panel { color: green; } .panel { color: purple; }',
  }

  const angularDocuments: readonly SourceDocument[] = [
    {
      uri: `${root}Components.ts`,
      languageId: 'typescript',
      content: `
        import { Component } from '@angular/core'

        @Component({
          standalone: true,
          templateUrl: './shared.html',
          styleUrl: './first.css',
        })
        class FirstComponent {}

        @Component({
          standalone: true,
          templateUrl: './shared.html',
          styleUrl: './second.css',
        })
        class SecondComponent {}
      `,
    },
  ]

  const vueDocuments: readonly SourceDocument[] = [
    {
      uri: `${root}First.vue`,
      languageId: 'vue',
      content: `
        <template src="./shared.html"></template>
        <style scoped src="./first.css"></style>
      `,
    },
    {
      uri: `${root}Second.vue`,
      languageId: 'vue',
      content: `
        <template src="./shared.html"></template>
        <style scoped src="./second.css"></style>
      `,
    },
  ]

  function createExternalFixture(documents: readonly SourceDocument[]) {
    const { analyzer, provider } = createFixtureProjectAnalyzer({
      name: 'contextual-external',
      documents: [...documents, template, firstStyle, secondStyle],
    })

    async function analyze() {
      const update = await analyzer.analyze()

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      return update.result
    }

    return { analyze, provider }
  }

  function templateContexts(results: ContextualResults) {
    return results.filter(
      ({ association }) =>
        association.context.kind === 'external-template' &&
        association.context.documentUri === template.uri,
    )
  }

  function establishedStyles(results: ContextualResults) {
    return templateContexts(results)
      .flatMap(({ conflicts }) => conflicts)
      .filter(({ outcome }) => outcome === 'established')
      .map(({ first }) => first.candidate.declaration.location.uri)
      .sort()
  }

  describe.each([
    { framework: 'Angular', documents: angularDocuments },
    { framework: 'Vue', documents: vueDocuments },
  ])('$framework external templates', ({ documents }) => {
    it('preserves independent component interpretations', async () => {
      const { analyze } = createExternalFixture(documents)
      const project = await analyze()
      const results = analyzeProjectContextualConflicts(project)
      const contexts = templateContexts(results)

      expect(project.externalTemplates).toHaveLength(2)
      expect(contexts).toHaveLength(2)

      expect(new Set(contexts.map(({ association }) => association.contextKey)).size).toBe(2)

      expect(project.externalTemplates[0]?.reference.component).not.toEqual(
        project.externalTemplates[1]?.reference.component,
      )

      expect(
        results.some(
          ({ association }) =>
            association.context.kind === 'document' &&
            association.context.documentUri === template.uri,
        ),
      ).toBe(false)
    })

    it('establishes conflicts only for the matching owned stylesheet', async () => {
      const { analyze } = createExternalFixture(documents)
      const results = analyzeProjectContextualConflicts(await analyze())

      expect(establishedStyles(results)).toEqual([firstStyle.uri])
    })

    it('establishes nested conflicts only for the matching owned stylesheet', async () => {
      const { analyze, provider } = createExternalFixture(documents)

      provider.register({
        ...firstStyle,
        content: '.card { color: red; & { color: blue; } }',
      })

      provider.register({
        ...secondStyle,
        content: '.card { color: green; & { color: purple; } }',
      })

      const results = analyzeProjectContextualConflicts(await analyze())

      expect(establishedStyles(results)).toEqual([firstStyle.uri, secondStyle.uri])

      const contexts = templateContexts(results)

      expect(contexts).toHaveLength(2)

      for (const { conflicts } of contexts) {
        const established = conflicts.filter(({ outcome }) => outcome === 'established')

        expect(established).toHaveLength(1)

        const conflict = established[0]

        if (!conflict) {
          throw new Error('Expected established nested conflict')
        }

        const candidates = [conflict.first.candidate, conflict.second.candidate]

        expect(new Set(candidates.map(({ declaration }) => declaration.location.uri)).size).toBe(1)

        expect(candidates.map(({ rule }) => rule.nesting?.length).sort()).toEqual([0, 1])
      }
    })

    it('establishes inherited declaration conflicts only for the matching owned stylesheet', async () => {
      const { analyze, provider } = createExternalFixture(documents)

      const first = {
        ...firstStyle,
        content: '.card { color: red; & { padding: 1rem; } color: blue; }',
      }

      const second = {
        ...secondStyle,
        content: '.card { color: green; & { padding: 1rem; } color: purple; }',
      }

      provider.register(first)
      provider.register(second)

      const results = analyzeProjectContextualConflicts(await analyze())

      expect(establishedStyles(results)).toEqual([firstStyle.uri, secondStyle.uri])

      const contexts = templateContexts(results)

      expect(contexts).toHaveLength(2)

      for (const { association, conflicts } of contexts) {
        const established = conflicts.filter(({ outcome }) => outcome === 'established')

        expect(established).toHaveLength(1)

        const conflict = established[0]

        if (!conflict || association.context.kind !== 'external-template') {
          throw new Error('Expected established external template conflict')
        }

        const candidates = [conflict.first.candidate, conflict.second.candidate]

        expect(candidates.map(({ rule }) => rule.selectorOrigin).sort()).toEqual([
          'authored',
          'inherited',
        ])

        expect(candidates.map(({ rule }) => rule.nesting?.length).sort()).toEqual([0, 1])

        for (const candidate of candidates) {
          expect(candidate.rule.scopes).toContainEqual({
            kind: 'component',
            owner: association.context.analysis.reference.component,
          })

          const location = candidate.declaration.location
          const stylesheet = [first, second].find(({ uri }) => uri === location.uri)

          if (!stylesheet) {
            throw new Error('Expected owned stylesheet source')
          }

          expect(
            stylesheet.content.slice(location.range.start.offset, location.range.end.offset),
          ).toContain('color:')
        }

        expect(new Set(candidates.map(({ declaration }) => declaration.location.uri)).size).toBe(1)
      }
    })

    it('preserves original markup and declaration locations', async () => {
      const { analyze } = createExternalFixture(documents)
      const results = analyzeProjectContextualConflicts(await analyze())

      const conflicts = templateContexts(results)
        .flatMap(({ conflicts }) => conflicts)
        .filter(({ outcome }) => outcome === 'established')

      expect(conflicts).toHaveLength(1)

      for (const conflict of conflicts) {
        const element = conflict.target.element

        if (element.origin !== 'authored') {
          throw new Error('Expected authored template element')
        }

        expect(element.location.uri).toBe(template.uri)

        for (const { candidate } of [conflict.first, conflict.second]) {
          const { location } = candidate.declaration

          expect(location.uri).toBe(firstStyle.uri)
          expect(
            firstStyle.content.slice(location.range.start.offset, location.range.end.offset),
          ).toContain('color:')
        }
      }
    })

    it('refreshes both interpretations after a shared template change', async () => {
      const { analyze, provider } = createExternalFixture(documents)
      const previous = await analyze()

      provider.register({
        ...template,
        content: '<article class="panel">Panel</article>',
      })

      const current = await analyze()

      expect(establishedStyles(analyzeProjectContextualConflicts(previous))).toEqual([
        firstStyle.uri,
      ])

      expect(establishedStyles(analyzeProjectContextualConflicts(current))).toEqual([
        secondStyle.uri,
      ])
    })

    it('removes and restores contextual template interpretations', async () => {
      const { analyze, provider } = createExternalFixture(documents)

      const previous = await analyze()
      expect(provider.remove(template.uri)).toBe(true)

      const removed = await analyze()

      expect(templateContexts(analyzeProjectContextualConflicts(removed))).toEqual([])
      expect(templateContexts(analyzeProjectContextualConflicts(previous))).toHaveLength(2)

      provider.register(template)

      const restored = await analyze()

      expect(templateContexts(analyzeProjectContextualConflicts(restored))).toHaveLength(2)
      expect(establishedStyles(analyzeProjectContextualConflicts(restored))).toEqual([
        firstStyle.uri,
      ])
    })
  })
})

describe('Educational references for conditional contextual conflicts', () => {
  it.each([
    {
      name: 'conditional first candidate',
      css: `
@supports (display: grid) {
  .card { color: red }
}
.card { color: blue }
`,
      outcomes: ['conditional', 'match'],
      concepts: ['css.feature-queries'],
    },
    {
      name: 'conditional second candidate',
      css: `
.card { color: red }
@media (min-width: 600px) {
  .card { color: blue }
}
`,
      outcomes: ['match', 'conditional'],
      concepts: ['css.media-queries'],
    },
    {
      name: 'shared conditional evidence',
      css: `
@media (min-width: 600px) {
  .card { color: red }
  .card { color: blue }
}
`,
      outcomes: ['conditional', 'conditional'],
      concepts: ['css.media-queries'],
    },
  ] as const)('preserves relevant references for $name', async (scenario) => {
    const { analyze, first, second } = createFixture({
      ...stylesheet,
      content: scenario.css,
    })

    const project = await analyze()
    const results = analyzeProjectContextualConflicts(project)

    const context = findContext(results, first.uri)

    const conditional = context.conflicts.filter(({ outcome }) => outcome === 'conditional')

    expect(conditional).toHaveLength(1)

    const conflict = conditional[0]

    if (!conflict) {
      throw new Error('Expected conditional contextual conflict')
    }

    expect([conflict.first.applicability.outcome, conflict.second.applicability.outcome]).toEqual(
      scenario.outcomes,
    )

    const explanation = explainContextualConflict(conflict)

    expect(explanation.reason).toEqual({
      family: 'conflict',
      code: 'conditional',
    })

    expectEducationalReferences(explanation, scenario.concepts)

    // The same stylesheet does not establish a conflict
    // for an unrelated, nonmatching markup target.
    const excluded = findContext(results, second.uri).conflicts

    expect(excluded.length).toBeGreaterThan(0)

    for (const candidate of excluded) {
      expect(candidate.outcome).toBe('excluded')
      expectEducationalReferences(explainContextualConflict(candidate), [])
    }
  })
})
