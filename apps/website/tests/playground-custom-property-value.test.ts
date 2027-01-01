import { resolveContextualCustomPropertyReference } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function resolveReference(css: string, consumer = 'var(--spacing)', unregistered = true) {
  const workspace = addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head>
<style>
${css}
.card { padding: ${consumer}; }
</style>
</head>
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

  const reference = project.contextualFindings.customProperties.references.find(
    ({ name, declaration }) => name === '--spacing' && declaration.property === 'padding',
  )

  if (!entry || !reference) {
    throw new Error('Expected contextual target and authored variable reference')
  }

  return resolveContextualCustomPropertyReference(
    entry.target,
    entry.association,
    reference,
    project.componentStyleBoundaries,
    project,
    unregistered ? { unregisteredCustomProperties: ['--spacing'] } : {},
  )
}

describe('Contextual custom property reference substitution', () => {
  it('substitutes an inherited authored definition', async () => {
    const result = await resolveReference(':root { --spacing: 1rem; }')

    expect(result).toMatchObject({
      status: 'substituted',
      source: 'definition',
      value: '1rem',
    })
    expect(result.trace.at(-1)?.target.element.tagName).toBe('html')
    expect(Object.isFrozen(result)).toBe(true)
  })

  it('substitutes a local definition before inherited alternatives', async () => {
    const result = await resolveReference(':root { --spacing: 1rem; } .card { --spacing: 2rem; }')

    expect(result).toMatchObject({
      status: 'substituted',
      source: 'definition',
      value: '2rem',
    })
    expect(result.trace).toHaveLength(1)
  })

  it('retains the definition when a fallback is also present', async () => {
    expect(
      await resolveReference(':root { --spacing: 1rem; }', 'var(--spacing, 16px)'),
    ).toMatchObject({
      status: 'substituted',
      source: 'definition',
      value: '1rem',
    })
  })

  it('substitutes an authored fallback for an absent definition', async () => {
    expect(await resolveReference('', 'var(--spacing, 16px)')).toMatchObject({
      status: 'substituted',
      source: 'fallback',
      value: '16px',
    })
  })

  it('substitutes a fallback after an explicit initial value', async () => {
    expect(
      await resolveReference(
        ':root { --spacing: 1rem; } .card { --spacing: initial; }',
        'var(--spacing, 16px)',
      ),
    ).toMatchObject({
      status: 'substituted',
      source: 'fallback',
      value: '16px',
    })
  })

  it('distinguishes a missing definition without a fallback', async () => {
    expect(await resolveReference('')).toMatchObject({
      status: 'unresolved',
      reason: 'missing-definition-and-fallback',
    })
  })

  it('does not use a fallback to bypass conditional uncertainty', async () => {
    expect(
      await resolveReference(
        '@media (min-width: 800px) { .card { --spacing: 2rem; } }',
        'var(--spacing, 16px)',
      ),
    ).toMatchObject({
      status: 'unresolved',
      reason: 'definition-unresolved',
    })
  })

  it('does not silently substitute unsupported nested definitions', async () => {
    expect(
      await resolveReference(
        ':root { --other: 2rem; --spacing: var(--other); }',
        'var(--spacing, 16px)',
      ),
    ).toMatchObject({
      status: 'unresolved',
      reason: 'unsupported-definition-value',
    })
  })

  it('requires established unregistered property semantics', async () => {
    expect(
      await resolveReference(':root { --spacing: 1rem; }', 'var(--spacing)', false),
    ).toMatchObject({
      status: 'unresolved',
      reason: 'registration-unavailable',
    })
  })
})
