import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'
import { cascadeExample } from '../src/playground/examples.js'
import { formatPlaygroundLocation, groupPlaygroundOccurrences } from '../src/playground/findings.js'

describe('Playground findings', () => {
  it('groups discovered class definitions and references', async () => {
    const analysis = createPlaygroundAnalysis()
    const update = await analysis.analyze(cascadeExample.sources)

    if (update.kind !== 'completed') {
      throw new Error('Expected completed analysis.')
    }

    const { definitions, references } = update.result.findings.classes

    const groups = groupPlaygroundOccurrences(
      definitions,
      references.flatMap((reference) => (reference.kind === 'unresolved' ? [] : [reference])),
    )

    const button = groups.find(({ name }) => name === 'button')

    expect(button?.definitions.length).toBeGreaterThan(0)
    expect(button?.references).toHaveLength(4)
    expect(update.result.diagnostics).toEqual([])
  })

  it('groups custom property definitions and references', async () => {
    const analysis = createPlaygroundAnalysis()
    const update = await analysis.analyze(cascadeExample.sources)

    if (update.kind !== 'completed') {
      throw new Error('Expected completed analysis.')
    }

    const { definitions, references } = update.result.findings.customProperties
    const groups = groupPlaygroundOccurrences(definitions, references)
    const primary = groups.find(({ name }) => name === '--color-primary')

    expect(primary?.definitions).toHaveLength(1)
    expect(primary?.references).toHaveLength(1)
  })

  it('retains occurrences without corresponding definitions or references', () => {
    const location = {
      uri: 'playground:///index.html',
      range: {
        start: { line: 2, column: 4, offset: 10 },
        end: { line: 2, column: 10, offset: 16 },
      },
    }

    expect(
      groupPlaygroundOccurrences([{ name: 'unused', location }], [{ name: 'missing', location }]),
    ).toEqual([
      {
        name: 'missing',
        definitions: [],
        references: [location],
      },
      {
        name: 'unused',
        definitions: [location],
        references: [],
      },
    ])
  })

  it('formats zero-based source positions as human-readable locations', () => {
    expect(
      formatPlaygroundLocation({
        uri: 'playground:///styles.css',
        range: {
          start: { line: 4, column: 2, offset: 20 },
          end: { line: 4, column: 8, offset: 26 },
        },
      }),
    ).toBe('styles.css:5:3')
  })
})
