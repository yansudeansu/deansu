import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundDiagnostics } from '../src/playground/diagnostics-presentation.js'
import { presentSourceLocation } from '../src/playground/source-presentation.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function analyze(css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    '<!doctype html><html><head><title>Example</title></head><body><p>Example</p></body></html>',
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated analysis')
  }

  return update.result
}

describe('Playground diagnostics', () => {
  it('presents shared HTML stylesheet resource diagnostics', async () => {
    let workspace = createPlaygroundWorkspace()
    const html = [
      '<!doctype html><html><head><title>Example</title>',
      '<link rel="stylesheet" href="./missing.css">',
      '<link rel="stylesheet" href="https://example.com/remote.css">',
      '<link rel="stylesheet" href="./styles.css" type="text/plain">',
      '<link rel="stylesheet" href="./styles.css" media="print" disabled>',
      '</head><body></body></html>',
    ].join('\n')

    workspace = addPlaygroundFile(workspace, null, 'index.html', html)
    workspace = addPlaygroundFile(workspace, null, 'styles.css', '')

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const reported = update.result.diagnostics.filter(({ code }) =>
      code.startsWith('core-resource-'),
    )
    const diagnostics = presentPlaygroundDiagnostics(update.result)

    expect(reported.map(({ code }) => code)).toEqual([
      'core-resource-missing',
      'core-resource-unsupported',
      'core-resource-unsupported',
    ])

    expect(diagnostics).toHaveLength(3)

    for (const diagnostic of reported) {
      if (!diagnostic.location) {
        throw new Error('Expected resource diagnostic location')
      }

      expect(diagnostics).toContainEqual(
        expect.objectContaining({
          severity: 'warning',
          title: diagnostic.message,
          source: presentSourceLocation(diagnostic.location),
        }),
      )
    }
  })

  it('does not present ordinary declaration overlaps as diagnostics', async () => {
    const result = await analyze('p { color: red; } p { color: blue; }')

    expect(result.findings.potentialStyleConflicts).toHaveLength(1)
    expect(presentPlaygroundDiagnostics(result)).toEqual([])
  })

  it('preserves reported diagnostic severity and source locations', async () => {
    const result = await analyze('p { color: red; }')
    const location = result.findings.styleRules[0]?.declarations[0]?.location

    if (!location) {
      throw new Error('Expected declaration location')
    }

    const diagnostics = presentPlaygroundDiagnostics({
      ...result,
      diagnostics: [
        {
          source: 'test-adapter',
          code: 'example',
          message: 'Example diagnostic',
          severity: 'error',
          documentUri: location.uri,
          location,
          relatedLocations: [location],
        },
      ],
    })

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      severity: 'error',
      title: 'Example diagnostic',
      description: 'test-adapter: example',
      source: {
        documentUri: location.uri,
        start: location.range.start.offset,
        end: location.range.end.offset,
      },
      relatedLocations: [
        {
          documentUri: location.uri,
          start: location.range.start.offset,
          end: location.range.end.offset,
        },
      ],
    })
  })

  it('preserves document-only diagnostic navigation', async () => {
    const result = await analyze('')

    const diagnostics = presentPlaygroundDiagnostics({
      ...result,
      diagnostics: [
        {
          source: 'test-adapter',
          code: 'example',
          message: 'Document diagnostic',
          severity: 'warning',
          documentUri: 'playground:///styles.css',
        },
      ],
    })

    expect(diagnostics[0]?.source).toEqual({
      documentUri: 'playground:///styles.css',
      label: 'styles.css',
    })
  })

  it('distinguishes unresolved references by fallback evidence', async () => {
    const result = await analyze(`
      :root { --brand: red; }
      p {
        color: var(--Brand);
        background: var(--surface, blue);
        margin: var(--gap,);
      }
    `)

    const diagnostics = presentPlaygroundDiagnostics(result)

    expect(diagnostics).toHaveLength(3)

    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: 'warning',
          title: 'Potentially unresolved custom property: --Brand',
          description: expect.stringContaining('No fallback'),
        }),
        expect.objectContaining({
          severity: 'info',
          title: 'Potentially unresolved custom property: --surface',
          description: expect.stringContaining('Fallback: blue'),
        }),
        expect.objectContaining({
          severity: 'info',
          title: 'Potentially unresolved custom property: --gap',
          description: expect.stringContaining('Empty fallback'),
        }),
      ]),
    )

    expect(
      diagnostics.every(({ source }) => source?.documentUri === 'playground:///styles.css'),
    ).toBe(true)
  })

  it('preserves potential cycle evidence without claiming runtime applicability', async () => {
    const result = await analyze(`
      :root {
        --a: var(--b);
        --b: var(--a);
      }
    `)

    const diagnostics = presentPlaygroundDiagnostics(result)

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      severity: 'warning',
      title: 'Potential custom property dependency cycle',
      description: expect.stringContaining('simultaneous applicability is not established'),
    })

    expect(diagnostics[0]?.relatedLocations).toHaveLength(2)
    expect(diagnostics[0]?.description).toContain('--a')
    expect(diagnostics[0]?.description).toContain('--b')
  })

  it('returns no diagnostics for an empty stylesheet', async () => {
    expect(presentPlaygroundDiagnostics(await analyze(''))).toEqual([])
  })
})
