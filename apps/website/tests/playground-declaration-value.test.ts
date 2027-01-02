import { substituteContextualPropertyValue } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

async function substitute(
  workspace: PlaygroundWorkspace,
  unregisteredCustomProperties: readonly string[] = [],
  options: Parameters<typeof createPlaygroundAnalyzer>[0] = {},
) {
  const update = await createPlaygroundAnalyzer(options).analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  const project = update.result
  const entry = collectPlaygroundContextualTargets(project).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored article')
  }

  const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'padding')

  return substituteContextualPropertyValue(entry.target, entry.association, ranking, project, {
    unregisteredCustomProperties,
  })
}

function fixture(css: string): PlaygroundWorkspace {
  return addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head><style>${css}</style></head>
<body><article class="card">Card</article></body>
</html>`,
  )
}

describe('Contextual declaration value substitution', () => {
  it('substitutes the actual HTML example padding declaration', async () => {
    const result = await substitute(await loadPlaygroundExample('html'), ['--card-spacing'])

    expect(result).toMatchObject({
      status: 'substituted',
      value: '1rem',
    })
    expect(result.authoredValue?.trim()).toBe('var(--card-spacing)')
    expect(result.references[0]?.trace.at(-1)?.ranking.leading?.declaration.location.uri).toBe(
      'playground:///styles/tokens.css',
    )
  })

  it('substitutes multiple independently authored references', async () => {
    const result = await substitute(
      fixture(`
        :root { --vertical: 1rem; --horizontal: 2rem; }
        .card { padding: var(--vertical) var(--horizontal); }
      `),
      ['--vertical', '--horizontal'],
    )

    expect(result).toMatchObject({
      status: 'substituted',
      value: '1rem 2rem',
    })
    expect(result.references.map(({ reference }) => reference.name)).toEqual([
      '--vertical',
      '--horizontal',
    ])
  })

  it('uses references belonging to the winning declaration only', async () => {
    const result = await substitute(
      fixture(`
        :root { --spacing: 2rem; --other: 3rem; }
        .card { padding: var(--other); }
        article.card { padding: var(--spacing); }
      `),
      ['--spacing', '--other'],
    )

    expect(result).toMatchObject({ status: 'substituted', value: '2rem' })
    expect(result.references.map(({ reference }) => reference.name)).toEqual(['--spacing'])
  })

  it('substitutes a literal fallback', async () => {
    expect(
      await substitute(fixture('.card { padding: var(--spacing, 16px); }'), ['--spacing']),
    ).toMatchObject({
      status: 'substituted',
      value: '16px',
    })
  })

  it('does not silently assume unregistered semantics', async () => {
    const result = await substitute(await loadPlaygroundExample('html'))

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'reference-unresolved',
      references: [{ reason: 'registration-unavailable' }],
    })
  })

  it('does not merge substituted tokens with adjacent authored tokens', async () => {
    const result = await substitute(
      fixture(':root { --spacing: 1; } .card { padding: var(--spacing)px; }'),
      ['--spacing'],
    )

    expect(result.status).not.toBe('substituted')
  })

  it('does not infer substitution within unsupported value functions', async () => {
    const result = await substitute(
      fixture(':root { --spacing: 1rem; } .card { padding: calc(var(--spacing) * 2); }'),
      ['--spacing'],
    )

    expect(result.status).not.toBe('substituted')
  })

  it('preserves unresolved React document-root inheritance', async () => {
    const result = await substitute(await loadPlaygroundExample('react'), ['--card-spacing'], {
      moduleStylesheetProfile: 'retained-static-imports',
    })

    expect(result).toMatchObject({
      status: 'unresolved',
      reason: 'reference-unresolved',
    })
  })
})
