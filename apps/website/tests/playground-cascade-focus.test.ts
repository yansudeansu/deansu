import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  focusPlaygroundCascade,
  presentPlaygroundCascade,
  selectPlaygroundCascadeTarget,
  selectPlaygroundCascadeTargetAtSource,
  type PlaygroundCascadeInspectorTarget,
} from '../src/playground/cascade-presentation.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'

const frameworks = ['html', 'react', 'angular', 'vue', 'svelte'] as const
const globalUri = 'playground:///styles/global.css'
const tokensUri = 'playground:///styles/tokens.css'

describe('Source-focused playground cascade', () => {
  it.each(frameworks)(
    'preserves cross-file cascade evidence while focusing %s source',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed analysis')
      }

      const targets = presentPlaygroundCascade(update.result)
      const article = targets.find(({ label }) => label === 'article.card')

      if (!article?.source) {
        throw new Error('Expected authored Card article')
      }

      const markup = focusPlaygroundCascade(targets, article.source.documentUri)

      expect(markup.find(({ id }) => id === article.id)?.properties).toBe(article.properties)

      expect(markup.every(({ nativeTarget }) => nativeTarget === true)).toBe(true)

      const stylesheet = focusPlaygroundCascade(targets, globalUri)
      const focusedArticle = stylesheet.find(({ id }) => id === article.id)

      if (!focusedArticle) {
        throw new Error('Expected Card affected by global stylesheet')
      }

      const color = article.properties.find(({ name }) => name === 'color')

      expect(color).toBeDefined()
      expect(focusedArticle.properties.find(({ name }) => name === 'color')).toBe(color)

      expect(
        stylesheet.every(({ properties }) =>
          properties.every(({ declarations }) =>
            declarations.some(({ source }) => source?.documentUri === globalUri),
          ),
        ),
      ).toBe(true)

      const ids = new Set(stylesheet.map(({ id }) => id))

      expect(stylesheet.every(({ parentId }) => parentId === undefined || ids.has(parentId))).toBe(
        true,
      )

      expect(focusPlaygroundCascade(targets, undefined)).toEqual([])
      expect(focusPlaygroundCascade(targets, 'playground:///missing.css')).toEqual([])
    },
  )

  it('does not display imported component contents in the React application file', async () => {
    const workspace = await loadPlaygroundExample('react')
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const targets = presentPlaygroundCascade(update.result)
    const focused = focusPlaygroundCascade(targets, 'playground:///src/App.tsx')

    expect(focused).toEqual([])
    expect(selectPlaygroundCascadeTarget(focused, null)).toBeNull()

    expect(targets.some(({ label }) => label === 'article.card')).toBe(true)

    const tokens = focusPlaygroundCascade(targets, tokensUri)

    expect(tokens.length).toBeGreaterThan(0)

    expect(
      tokens.every(({ properties }) =>
        properties.every(({ declarations }) =>
          declarations.some(({ source }) => source?.documentUri === tokensUri),
        ),
      ),
    ).toBe(true)
  })

  it('preserves target identity without retaining invisible tree parents', () => {
    const uri = 'playground:///Card.tsx'
    const targets: readonly PlaygroundCascadeInspectorTarget[] = [
      {
        id: 'hidden-parent',
        label: 'component',
        nativeTarget: false,
        properties: [],
      },
      {
        id: 'article',
        parentId: 'hidden-parent',
        label: 'article.card',
        nativeTarget: true,
        authoredNative: true,
        source: { documentUri: uri, label: 'Card.tsx:1:1', start: 0, end: 22 },
        properties: [],
      },
      {
        id: 'title',
        parentId: 'article',
        label: 'h2',
        nativeTarget: true,
        authoredNative: true,
        source: { documentUri: uri, label: 'Card.tsx:2:1', start: 23, end: 27 },
        properties: [],
      },
    ]

    const focused = focusPlaygroundCascade(targets, uri)

    expect(focused.map(({ id }) => id)).toEqual(['article', 'title'])
    expect(focused[0]?.parentId).toBeUndefined()
    expect(focused[1]?.parentId).toBe('article')
    expect(targets[1]?.parentId).toBe('hidden-parent')
    expect(selectPlaygroundCascadeTarget(focused, 'title')).toBe('title')
  })
})

describe('Source-position cascade target selection', () => {
  it.each(['html', 'react', 'angular', 'vue', 'svelte'] as const)(
    'selects the Card status element from its stylesheet rule in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed analysis')
      }

      const document = update.result.sourceDocuments.find(
        ({ uri, content }) =>
          uri.startsWith('playground:///src/components/') && content.includes('.card-status'),
      )

      if (!document) {
        throw new Error('Expected authored Card status stylesheet')
      }

      const targets = focusPlaygroundCascade(presentPlaygroundCascade(update.result), document.uri)

      const article = targets.find(({ label }) => label === 'article.card')
      const status = targets.find(({ label }) => label === 'span.card-status')

      if (!article || !status) {
        throw new Error('Expected authored Card and status targets')
      }

      const ruleOffset = document.content.indexOf('.card-status') + 1
      const valueOffset = document.content.indexOf('font-weight', ruleOffset)

      expect(valueOffset).toBeGreaterThan(ruleOffset)

      expect(
        selectPlaygroundCascadeTargetAtSource(targets, document.uri, ruleOffset, article.id),
      ).toBe(status.id)

      expect(
        selectPlaygroundCascadeTargetAtSource(targets, document.uri, valueOffset, article.id),
      ).toBe(status.id)
    },
  )

  it('selects an authored markup target from its start tag', async () => {
    const workspace = await loadPlaygroundExample('html')
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed analysis')
    }

    const uri = 'playground:///src/index.html'
    const document = update.result.sourceDocuments.find(({ uri: sourceUri }) => sourceUri === uri)
    const targets = focusPlaygroundCascade(presentPlaygroundCascade(update.result), uri)

    const article = targets.find(({ label }) => label === 'article.card')
    const status = targets.find(({ label }) => label === 'span.card-status')

    if (!document || !article || !status) {
      throw new Error('Expected authored HTML Card')
    }

    expect(
      selectPlaygroundCascadeTargetAtSource(
        targets,
        uri,
        document.content.indexOf('class="card-status"'),
        article.id,
      ),
    ).toBe(status.id)

    expect(
      selectPlaygroundCascadeTargetAtSource(targets, uri, document.content.length, status.id),
    ).toBe(status.id)
  })
})
