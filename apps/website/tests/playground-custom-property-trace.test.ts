import { traceContextualCustomPropertyDefinitions } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'

async function traceProperty(css: string, property = '--spacing') {
  const workspace = addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head><style>${css}</style></head>
<body><article class="card">Card</article></body>
</html>`,
  )

  const update = await createPlaygroundAnalyzer().analyze(workspace)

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

  return traceContextualCustomPropertyDefinitions(
    entry.target,
    entry.association,
    property,
    project.componentStyleBoundaries,
    project,
  )
}

describe('Contextual custom property definition tracing', () => {
  it('finds an authored root definition through HTML ancestry', async () => {
    const steps = await traceProperty(':root { --spacing: 1rem; }')

    expect(steps.map(({ target }) => target.element.tagName)).toEqual(['article', 'body', 'html'])

    expect(steps.map(({ reason }) => reason)).toEqual([
      'potential-default-inheritance',
      'potential-default-inheritance',
      'authored-definition',
    ])

    expect(steps.at(-1)?.ranking.leading?.declaration.value.trim()).toBe('1rem')
    expect(steps.at(-1)?.pathEvidence).toBe('registration-dependent')
    expect(steps.at(-1)?.ranking.leading?.declaration.location.uri).toBe('playground:///index.html')
    expect(Object.isFrozen(steps)).toBe(true)
  })

  it('prefers a local definition without searching inherited alternatives', async () => {
    const steps = await traceProperty(':root { --spacing: 1rem; } .card { --spacing: 2rem; }')

    expect(steps).toHaveLength(1)
    expect(steps[0]?.reason).toBe('authored-definition')
    expect(steps[0]?.pathEvidence).toBe('established')
    expect(steps[0]?.ranking.leading?.declaration.value.trim()).toBe('2rem')
  })

  it('preserves explicit inheritance', async () => {
    const steps = await traceProperty('body { --spacing: 2rem; } .card { --spacing: inherit; }')

    expect(steps.map(({ reason }) => reason)).toEqual([
      'explicit-inheritance',
      'authored-definition',
    ])
    expect(steps.at(-1)?.pathEvidence).toBe('established')
    expect(steps.at(-1)?.ranking.leading?.declaration.value.trim()).toBe('2rem')
  })

  it('stops ancestor lookup for initial', async () => {
    const steps = await traceProperty(':root { --spacing: 1rem; } .card { --spacing: initial; }')

    expect(steps).toHaveLength(1)
    expect(steps[0]?.reason).toBe('explicit-initial')
  })

  it('preserves registration-dependent unset inheritance', async () => {
    const steps = await traceProperty('body { --spacing: 2rem; } .card { --spacing: unset; }')

    expect(steps.map(({ reason }) => reason)).toEqual([
      'potential-unset-inheritance',
      'authored-definition',
    ])
    expect(steps.at(-1)?.pathEvidence).toBe('registration-dependent')
  })

  it('does not bypass conditional definitions', async () => {
    const steps = await traceProperty(`
      :root { --spacing: 1rem; }
      @media (min-width: 800px) {
        .card { --spacing: 2rem; }
      }
    `)

    expect(steps).toHaveLength(1)
    expect(steps[0]?.reason).toBe('unresolved-ranking')
    expect(steps[0]?.ranking.status).toBe('conditional')
  })

  it('preserves case-sensitive names', async () => {
    const steps = await traceProperty(
      ':root { --Spacing: 1rem; } .card { --spacing: 2rem; }',
      '--Spacing',
    )

    expect(steps.at(-1)?.target.element.tagName).toBe('html')
    expect(steps.at(-1)?.ranking.leading?.declaration.value.trim()).toBe('1rem')
  })

  it('terminates at the document root without inventing a definition', async () => {
    const steps = await traceProperty('.card { padding: 1rem; }')

    expect(steps.at(-1)?.target.element.tagName).toBe('html')
    expect(steps.at(-1)?.reason).toBe('document-root-initial')
    expect(steps.at(-1)?.ranking.leading).toBeUndefined()
  })

  it('does not invent a document root inside React', async () => {
    const workspace = await loadPlaygroundExample('react')
    const update = await createPlaygroundAnalyzer().analyze(workspace)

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

    const steps = traceContextualCustomPropertyDefinitions(
      entry.target,
      entry.association,
      '--card-spacing',
      project.componentStyleBoundaries,
      project,
    )

    expect(steps).toHaveLength(1)
    expect(steps[0]?.reason).toBe('unresolved-ranking')
  })
})
