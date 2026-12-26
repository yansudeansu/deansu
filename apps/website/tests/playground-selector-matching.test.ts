import { cssAdapter } from '@deansu/adapter-css'
import type { MarkupElement } from '@deansu/contracts'
import { matchSelectorPattern } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'

const sources = {
  html: `
    <article class="settings-card">
      <h2>Project settings</h2>
      <p>Manage your project preferences.</p>
    </article>

    <p class="status-message">Changes saved.</p>
  `,
  css: `
    body {
      color: #141c25;
    }

    p {
      color: purple;
    }

    .status-message {
      color: hotpink;
    }

    .settings-card p {
      margin: 12px 0 24px;
    }

    .status-message:hover {
      color: red;
    }

    p:not(.status-message) {
      font-weight: bold;
    }
  `,
}

async function analyze() {
  const analysis = createPlaygroundAnalysis()
  const update = await analysis.analyze(sources)

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result
}

describe('Playground selector matching', () => {
  it('matches authored selectors against the correct paragraphs', async () => {
    const result = await analyze()

    const markup = result.documents.find((document) => document.kind === 'framework')

    if (markup?.kind !== 'framework' || !markup.result.elements) {
      throw new Error('Expected normalized HTML elements')
    }

    const elements = markup.result.elements
    const [article, statusMessage] = elements
    const preferences = article?.children.find((element) => element.tagName === 'p')

    if (!article || !preferences || !statusMessage) {
      throw new Error('Expected both paragraphs')
    }

    const body: MarkupElement = {
      origin: 'implicit',
      tagName: 'body',
      attributes: [],
      children: elements,
    }

    const html: MarkupElement = {
      origin: 'implicit',
      tagName: 'html',
      attributes: [],
      children: [body],
    }

    const selectors = result.findings.styleRules.flatMap((rule) => rule.selectors)

    const matches = (path: readonly MarkupElement[]) =>
      Object.fromEntries(
        selectors.map((selector) => [selector.text, matchSelectorPattern(selector.pattern, path)]),
      )

    expect(matches([html, body, article, preferences])).toEqual({
      body: 'no-match',
      p: 'match',
      '.status-message': 'no-match',
      '.settings-card p': 'match',
      '.status-message:hover': 'no-match',
      'p:not(.status-message)': 'unsupported',
    })

    expect(matches([html, body, statusMessage])).toEqual({
      body: 'no-match',
      p: 'match',
      '.status-message': 'match',
      '.settings-card p': 'no-match',
      '.status-message:hover': 'conditional',
      'p:not(.status-message)': 'unsupported',
    })

    expect(matches([html, body]).body).toBe('match')
  })

  it('preserves immutable selector patterns in analysis snapshots', async () => {
    const result = await analyze()

    const selector = result.findings.styleRules
      .flatMap((rule) => rule.selectors)
      .find((candidate) => candidate.text === '.settings-card p')

    const pattern = selector?.pattern

    if (!pattern) {
      throw new Error('Expected a normalized selector pattern')
    }

    expect(pattern).toHaveLength(2)
    expect(Object.isFrozen(pattern)).toBe(true)

    for (const compound of pattern) {
      expect(Object.isFrozen(compound)).toBe(true)
      expect(Object.isFrozen(compound.tests)).toBe(true)

      for (const test of compound.tests) {
        expect(Object.isFrozen(test)).toBe(true)
      }
    }
  })

  it('preserves the default CSS adapter output', async () => {
    const result = await cssAdapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content: sources.css,
    })

    expect(result.status).toBe('complete')
    expect(result.rules).toHaveLength(6)

    for (const rule of result.rules) {
      for (const selector of rule.selectors) {
        expect(selector).not.toHaveProperty('pattern')
      }
    }
  })
})
