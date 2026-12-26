import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'
import {
  cascadeExample,
  notificationExample,
  playgroundExamples,
  themeExample,
  type PlaygroundExample,
} from '../src/playground/examples.js'
import { createPreviewDocument } from '../src/playground/preview.js'

async function analyze(example: PlaygroundExample) {
  const update = await createPlaygroundAnalysis().analyze(example.sources)

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result
}

describe('Playground examples', () => {
  it('provides distinct projects with stable identifiers', () => {
    expect(playgroundExamples[0]).toBe(cascadeExample)
    expect(playgroundExamples.length).toBeGreaterThanOrEqual(3)

    const identifiers = playgroundExamples.map((example) => example.id)
    const titles = playgroundExamples.map((example) => example.title)

    expect(new Set(identifiers).size).toBe(playgroundExamples.length)
    expect(new Set(titles).size).toBe(playgroundExamples.length)
  })

  it.each(playgroundExamples)('analyzes $title locally', async (example) => {
    const result = await analyze(example)

    expect(result.mode).toBe('static')
    expect(result.documents).toHaveLength(2)
    expect(result.diagnostics).toEqual([])
    expect(result.findings.styleRules.length).toBeGreaterThan(0)
    expect(result.findings.classes.definitions.length).toBeGreaterThan(0)
    expect(result.findings.classes.references.length).toBeGreaterThan(0)
  })

  it.each(playgroundExamples)('renders $title through the isolated preview', (example) => {
    const preview = createPreviewDocument(example.sources)

    expect(preview).toContain('Content-Security-Policy')
    expect(preview).toContain(encodeURIComponent(example.sources.css))
    expect(preview).not.toContain('<script')
  })

  it('demonstrates shared alert classes and contextual styles', async () => {
    const result = await analyze(notificationExample)

    const references = result.findings.classes.references.filter(
      (reference) => reference.kind !== 'unresolved' && reference.name === 'notification',
    )

    expect(references).toHaveLength(3)
    expect(result.findings.potentialStyleConflicts.length).toBeGreaterThan(0)
  })

  it('demonstrates dependencies, fallbacks and potential cycles', async () => {
    const result = await analyze(themeExample)

    const { dependencies, potentiallyUnresolvedReferences, potentialCycles } =
      result.findings.customProperties

    expect(
      dependencies.some(
        ({ reference, definition }) =>
          reference.name === '--brand' && definition.name === '--brand',
      ),
    ).toBe(true)

    expect(potentiallyUnresolvedReferences.map((reference) => reference.name)).toEqual(
      expect.arrayContaining(['--swatch-border', '--button-radius', '--action-hover']),
    )

    expect(
      potentiallyUnresolvedReferences.every((reference) => reference.fallback !== undefined),
    ).toBe(true)

    expect(potentialCycles).toHaveLength(1)

    expect(potentialCycles[0]?.definitions.map((definition) => definition.name)).toEqual(
      expect.arrayContaining(['--radius-card', '--radius-panel']),
    )
  })
})
