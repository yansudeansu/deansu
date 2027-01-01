import { cssAdapter } from '@deansu/adapter-css'
import type { MarkupElement } from '@deansu/contracts'
import { matchSelectorPattern } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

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
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html><html><head><title>Settings</title></head><body>${sources.html}</body></html>`,
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', sources.css)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return update.result
}

describe('Playground selector matching', () => {
  it('matches authored selectors against the correct paragraphs', async () => {
    const result = await analyze()

    const targets = collectPlaygroundContextualTargets(result).map(({ target }) => target)
    const preferences = targets.find(
      ({ element, path }) => element.tagName === 'p' && path.at(-2)?.tagName === 'article',
    )
    const statusMessage = targets.find(
      ({ element }) =>
        element.tagName === 'p' &&
        element.attributes.some(
          ({ name, value }) => name === 'class' && value === 'status-message',
        ),
    )
    const body = targets.find(({ element }) => element.tagName === 'body')

    if (!preferences || !statusMessage || !body) {
      throw new Error('Expected normalized document targets')
    }

    const selectors = result.findings.styleRules.flatMap((rule) => rule.selectors)

    const matches = (path: readonly MarkupElement[]) =>
      Object.fromEntries(
        selectors.map((selector) => [selector.text, matchSelectorPattern(selector.pattern, path)]),
      )

    expect(matches(preferences.path)).toEqual({
      body: 'no-match',
      p: 'match',
      '.status-message': 'no-match',
      '.settings-card p': 'match',
      '.status-message:hover': 'no-match',
      'p:not(.status-message)': 'match',
    })

    expect(matches(statusMessage.path)).toEqual({
      body: 'no-match',
      p: 'match',
      '.status-message': 'match',
      '.settings-card p': 'no-match',
      '.status-message:hover': 'conditional',
      'p:not(.status-message)': 'no-match',
    })

    expect(matches(body.path).body).toBe('match')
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
