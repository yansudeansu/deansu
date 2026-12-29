import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'
import { buildPlaygroundDependencyGraph } from '../src/playground/dependency-graph.js'

async function analyze(html: string, css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html><html><head><title>Example</title></head><body>${html}</body></html>`,
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return update.result
}

describe('Playground dependency graph', () => {
  it('represents empty workspace documents without relationships', async () => {
    const graph = buildPlaygroundDependencyGraph(await analyze('', ''))

    expect(graph.nodes.map(({ kind, label }) => ({ kind, label }))).toEqual([
      { kind: 'document', label: 'index.html' },
      { kind: 'document', label: 'styles.css' },
    ])

    expect(graph.edges).toEqual([])

    for (const node of graph.nodes) {
      expect(node.location?.range).toEqual({
        start: { line: 0, column: 0, offset: 0 },
        end: { line: 0, column: 0, offset: 0 },
      })
    }
  })

  it('connects class definitions and references through a shared symbol', async () => {
    const result = await analyze('<button class="button">Save</button>', '.button { color: blue; }')

    const graph = buildPlaygroundDependencyGraph(result)

    expect(graph.nodes).toHaveLength(5)
    expect(graph.edges).toHaveLength(4)

    const symbol = graph.nodes.find(({ kind }) => kind === 'class')
    const definition = graph.nodes.find(({ kind }) => kind === 'class-definition')
    const reference = graph.nodes.find(({ kind }) => kind === 'class-reference')
    const html = graph.nodes.find(({ label }) => label === 'index.html')
    const css = graph.nodes.find(({ label }) => label === 'styles.css')

    expect(symbol?.label).toBe('.button')
    expect(symbol?.location).toBeUndefined()
    expect(definition?.location).toEqual(result.findings.classes.definitions[0]?.location)
    expect(reference?.location).toEqual(result.findings.classes.references[0]?.location)

    expect(graph.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'contains',
          source: html?.id,
          target: reference?.id,
        }),
        expect.objectContaining({
          kind: 'contains',
          source: css?.id,
          target: definition?.id,
        }),
        expect.objectContaining({
          kind: 'defines',
          source: definition?.id,
          target: symbol?.id,
        }),
        expect.objectContaining({
          kind: 'references',
          source: reference?.id,
          target: symbol?.id,
        }),
      ]),
    )
  })

  it('preserves distinct occurrences without duplicating class symbols', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<button class="button">Save</button><button class="button">Cancel</button>',
        '.button { color: blue; } .button:hover { background-color: navy; }',
      ),
    )

    expect(graph.nodes.filter(({ kind }) => kind === 'class')).toHaveLength(1)
    expect(graph.nodes.filter(({ kind }) => kind === 'class-definition')).toHaveLength(2)
    expect(graph.nodes.filter(({ kind }) => kind === 'class-reference')).toHaveLength(2)

    expect(graph.nodes).toHaveLength(7)
    expect(graph.edges).toHaveLength(8)
    expect(new Set(graph.nodes.map(({ id }) => id)).size).toBe(graph.nodes.length)
    expect(new Set(graph.edges.map(({ id }) => id)).size).toBe(graph.edges.length)
  })

  it('preserves classes without corresponding definitions or references', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze('<div class="missing"></div>', '.unused { color: red; }'),
    )

    const symbols = graph.nodes.filter(({ kind }) => kind === 'class')

    expect(symbols.map(({ label }) => label).toSorted()).toEqual(['.missing', '.unused'])

    const missing = symbols.find(({ label }) => label === '.missing')
    const unused = symbols.find(({ label }) => label === '.unused')

    expect(graph.edges.filter(({ target }) => target === missing?.id)).toEqual([
      expect.objectContaining({ kind: 'references' }),
    ])

    expect(graph.edges.filter(({ target }) => target === unused?.id)).toEqual([
      expect.objectContaining({ kind: 'defines' }),
    ])
  })

  it('preserves case-sensitive class names', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze('<div class="Button"></div>', '.button { color: blue; }'),
    )

    const symbols = graph.nodes.filter(({ kind }) => kind === 'class')

    expect(symbols).toHaveLength(2)
    expect(symbols.map(({ label }) => label)).toEqual(
      expect.arrayContaining(['.button', '.Button']),
    )
  })

  it('produces deterministic identities across equivalent analysis results', async () => {
    const html = '<div class="card"></div>'
    const css = '.card { color: blue; }'

    const first = buildPlaygroundDependencyGraph(await analyze(html, css))
    const second = buildPlaygroundDependencyGraph(await analyze(html, css))

    expect(second).toEqual(first)
  })

  it('connects only existing graph nodes', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<div class="card primary"></div>',
        '.card { color: blue; } .primary { color: red; }',
      ),
    )

    const ids = new Set(graph.nodes.map(({ id }) => id))

    for (const edge of graph.edges) {
      expect(ids.has(edge.source)).toBe(true)
      expect(ids.has(edge.target)).toBe(true)
    }
  })
})

describe('Playground custom property dependency graph', () => {
  it('projects custom property occurrences and inferred dependencies', async () => {
    const result = await analyze(
      '<div class="card"></div>',
      ':root { --accent: blue; } .card { color: var(--accent); }',
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const symbol = graph.nodes.find(({ kind }) => kind === 'custom-property')
    const definition = graph.nodes.find(({ kind }) => kind === 'custom-property-definition')
    const reference = graph.nodes.find(({ kind }) => kind === 'custom-property-reference')

    expect(symbol?.label).toBe('--accent')
    expect(symbol?.location).toBeUndefined()
    expect(definition?.location).toEqual(result.findings.customProperties.definitions[0]?.location)
    expect(reference?.location).toEqual(result.findings.customProperties.references[0]?.location)
    expect(reference?.potentiallyUnresolved).toBe(false)

    expect(graph.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'defines',
          source: definition?.id,
          target: symbol?.id,
        }),
        expect.objectContaining({
          kind: 'references',
          source: reference?.id,
          target: symbol?.id,
        }),
        expect.objectContaining({
          kind: 'depends-on',
          source: reference?.id,
          target: definition?.id,
          evidence: result.findings.customProperties.dependencies[0]?.evidence,
          potentialCycle: false,
        }),
      ]),
    )
  })

  it('preserves multiple candidate definitions and their evidence', async () => {
    const result = await analyze(
      '<div class="card"></div>',
      `
        :root { --accent: blue; }
        .card { --accent: red; color: var(--accent); }
      `,
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const dependencies = graph.edges.filter(({ kind }) => kind === 'depends-on')

    expect(graph.nodes.filter(({ kind }) => kind === 'custom-property')).toHaveLength(1)
    expect(graph.nodes.filter(({ kind }) => kind === 'custom-property-definition')).toHaveLength(2)
    expect(dependencies).toHaveLength(2)
    expect(new Set(dependencies.map(({ target }) => target)).size).toBe(2)

    expect(dependencies.map(({ evidence }) => evidence)).toEqual(
      expect.arrayContaining(
        result.findings.customProperties.dependencies.map(({ evidence }) => evidence),
      ),
    )
  })

  it('retains potentially unresolved references without inventing dependencies', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze('<div class="card"></div>', '.card { color: var(--missing, blue); }'),
    )

    const reference = graph.nodes.find(({ kind }) => kind === 'custom-property-reference')

    expect(reference).toMatchObject({
      label: '--missing',
      potentiallyUnresolved: true,
    })

    expect(graph.nodes.filter(({ kind }) => kind === 'custom-property-definition')).toEqual([])
    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toEqual([])
  })

  it('preserves case-sensitive custom property names', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<div class="card"></div>',
        ':root { --Accent: blue; } .card { color: var(--accent); }',
      ),
    )

    const symbols = graph.nodes.filter(({ kind }) => kind === 'custom-property')

    expect(symbols.map(({ label }) => label).toSorted()).toEqual(['--Accent', '--accent'])
    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toEqual([])
  })

  it('preserves repeated references as distinct occurrences', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<div class="card"></div>',
        `
          :root { --accent: blue; }
          .card {
            color: var(--accent);
            border-color: var(--accent);
          }
        `,
      ),
    )

    const references = graph.nodes.filter(({ kind }) => kind === 'custom-property-reference')
    const dependencies = graph.edges.filter(({ kind }) => kind === 'depends-on')

    expect(references).toHaveLength(2)
    expect(dependencies).toHaveLength(2)
    expect(new Set(references.map(({ id }) => id)).size).toBe(2)
    expect(new Set(dependencies.map(({ source }) => source)).size).toBe(2)
    expect(new Set(dependencies.map(({ target }) => target)).size).toBe(1)
  })

  it('marks dependency edges participating in potential cycle witnesses', async () => {
    const result = await analyze(
      '',
      `
        :root {
          --first: var(--second);
          --second: var(--first);
          --third: blue;
          --fourth: var(--third);
        }
      `,
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const dependencies = graph.edges.filter(({ kind }) => kind === 'depends-on')
    const cycleEdges = dependencies.filter(({ potentialCycle }) => potentialCycle)

    expect(result.findings.customProperties.potentialCycles.length).toBeGreaterThan(0)
    expect(dependencies).toHaveLength(3)
    expect(cycleEdges).toHaveLength(2)

    const nodes = new Map(graph.nodes.map((node) => [node.id, node]))

    expect(cycleEdges.map(({ source }) => nodes.get(source)?.label).toSorted()).toEqual([
      '--first',
      '--second',
    ])

    expect(dependencies.filter(({ potentialCycle }) => !potentialCycle)).toEqual([
      expect.objectContaining({
        source: graph.nodes.find(
          ({ kind, label }) => kind === 'custom-property-reference' && label === '--third',
        )?.id,
      }),
    ])
  })
})

describe('Playground potential conflict graph', () => {
  it('projects conflict candidates with their original source locations', async () => {
    const result = await analyze(
      '<button class="button primary">Save</button>',
      '.button { color: blue; } .button.primary { color: red; }',
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const candidates = graph.nodes.filter(({ kind }) => kind === 'conflict-candidate')
    const conflicts = graph.edges.filter(({ kind }) => kind === 'potential-conflict')
    const conflict = result.findings.potentialStyleConflicts[0]

    expect(result.findings.potentialStyleConflicts).toHaveLength(1)
    expect(candidates).toHaveLength(2)
    expect(conflicts).toHaveLength(1)

    expect(candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: '.button — color: blue',
          location: conflict?.first.declaration.location,
        }),
        expect.objectContaining({
          label: '.button.primary — color: red',
          location: conflict?.second.declaration.location,
        }),
      ]),
    )

    const document = graph.nodes.find(
      ({ kind, label }) => kind === 'document' && label === 'styles.css',
    )

    for (const candidate of candidates) {
      expect(graph.edges).toContainEqual(
        expect.objectContaining({
          kind: 'contains',
          source: document?.id,
          target: candidate.id,
        }),
      )
    }
  })

  it('preserves inferred conflict evidence and overlapping properties', async () => {
    const result = await analyze(
      '<button class="button primary">Save</button>',
      '.button { color: blue; } .button.primary { color: red; }',
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const conflict = result.findings.potentialStyleConflicts[0]
    const edge = graph.edges.find(({ kind }) => kind === 'potential-conflict')

    expect(edge).toMatchObject({
      kind: 'potential-conflict',
      evidence: conflict?.evidence,
      overlappingProperties: ['color'],
    })

    expect(edge?.evidence?.kind).toBe('inferred')

    const source = graph.nodes.find(({ id }) => id === edge?.source)
    const target = graph.nodes.find(({ id }) => id === edge?.target)

    expect(source?.kind).toBe('conflict-candidate')
    expect(target?.kind).toBe('conflict-candidate')
    expect(source?.location).toEqual(conflict?.first.declaration.location)
    expect(target?.location).toEqual(conflict?.second.declaration.location)
    expect(source?.id).not.toBe(target?.id)
  })

  it('reuses candidates participating in multiple potential conflicts', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<button class="button primary">Save</button>',
        `
          .button { color: blue; }
          .button.primary { color: red; }
          .button.primary:hover { color: navy; }
        `,
      ),
    )

    const candidates = graph.nodes.filter(({ kind }) => kind === 'conflict-candidate')
    const conflicts = graph.edges.filter(({ kind }) => kind === 'potential-conflict')

    expect(candidates).toHaveLength(3)
    expect(conflicts).toHaveLength(3)
    expect(new Set(candidates.map(({ id }) => id)).size).toBe(3)
    expect(new Set(conflicts.map(({ id }) => id)).size).toBe(3)

    for (const candidate of candidates) {
      expect(
        conflicts.filter(
          ({ source, target }) => source === candidate.id || target === candidate.id,
        ),
      ).toHaveLength(2)

      expect(
        graph.edges.filter(({ kind, target }) => kind === 'contains' && target === candidate.id),
      ).toHaveLength(1)
    }
  })

  it('preserves overlapping properties between shorthand and longhand declarations', async () => {
    const result = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button { font: 16px sans-serif; }
        .button.primary { font-weight: bold; }
      `,
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const conflicts = graph.edges.filter(({ kind }) => kind === 'potential-conflict')

    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]?.overlappingProperties).toContain('font-weight')
    expect(conflicts[0]?.overlappingProperties).toEqual(
      result.findings.potentialStyleConflicts[0]?.overlappingProperties,
    )
  })

  it('does not invent conflicts between non-overlapping declarations', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<button class="button primary">Save</button>',
        '.button { color: blue; } .button.primary { background-color: red; }',
      ),
    )

    expect(graph.nodes.filter(({ kind }) => kind === 'conflict-candidate')).toEqual([])
    expect(graph.edges.filter(({ kind }) => kind === 'potential-conflict')).toEqual([])
  })
})

describe('Playground custom property dependency chains', () => {
  it('connects definitions to references within their declaration values', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '<div class="card"></div>',
        `
          :root {
            --primary: blue;
            --accent: var(--primary, red);
          }
          .card { color: var(--accent); }
        `,
      ),
    )

    const accent = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-definition' && label === '--accent',
    )

    const primary = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-reference' && label === '--primary',
    )

    expect(accent).toBeDefined()
    expect(primary).toBeDefined()

    expect(graph.edges.filter(({ kind }) => kind === 'uses')).toEqual([
      expect.objectContaining({
        source: accent?.id,
        target: primary?.id,
      }),
    ])

    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toHaveLength(2)
  })

  it('associates references with their exact consuming declaration', async () => {
    const result = await analyze(
      '',
      `
        :root {
          --accent: var(--first);
          --accent: var(--second);
        }
      `,
    )

    const graph = buildPlaygroundDependencyGraph(result)
    const uses = graph.edges.filter(({ kind }) => kind === 'uses')
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]))

    expect(uses).toHaveLength(2)
    expect(new Set(uses.map(({ source }) => source)).size).toBe(2)

    for (const edge of uses) {
      const source = nodes.get(edge.source)
      const target = nodes.get(edge.target)
      const sourceLocation = source?.location
      const targetLocation = target?.location

      if (!sourceLocation || !targetLocation) {
        throw new Error('Expected authored dependency locations')
      }

      const definition = result.findings.customProperties.definitions.find(
        ({ location }) =>
          location.uri === sourceLocation.uri &&
          location.range.start.offset === sourceLocation.range.start.offset,
      )

      const reference = result.findings.customProperties.references.find(
        ({ location }) =>
          location.uri === targetLocation.uri &&
          location.range.start.offset === targetLocation.range.start.offset,
      )

      expect(definition).toBeDefined()
      expect(reference).toBeDefined()
      expect(definition?.declaration.location).toEqual(reference?.declaration.location)
    }
  })

  it('preserves nested fallback references and their authored locations', async () => {
    const result = await analyze('', ':root { --accent: var(--missing, var(--secondary, blue)); }')

    const graph = buildPlaygroundDependencyGraph(result)
    const references = graph.nodes.filter(({ kind }) => kind === 'custom-property-reference')

    expect(references).toHaveLength(2)
    expect(graph.edges.filter(({ kind }) => kind === 'uses')).toHaveLength(2)

    for (const reference of references) {
      const original = result.findings.customProperties.references.find(
        ({ name }) => name === reference.label,
      )

      expect(original?.fallback).toBeDefined()
      expect(reference.fallback).toEqual(original?.fallback)
      expect(reference.potentiallyUnresolved).toBe(true)
    }

    expect(references.find(({ label }) => label === '--missing')?.fallback?.text.trim()).toBe(
      'var(--secondary, blue)',
    )

    expect(references.find(({ label }) => label === '--secondary')?.fallback?.text.trim()).toBe(
      'blue',
    )
  })

  it('distinguishes an empty fallback from an absent fallback', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze('', ':root { --first: var(--missing,); --second: var(--other); }'),
    )

    const empty = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-reference' && label === '--missing',
    )

    const absent = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-reference' && label === '--other',
    )

    expect(empty).toBeDefined()
    expect(absent).toBeDefined()
    expect(empty?.fallback?.text).toBe('')
    expect(absent?.fallback).toBeUndefined()
    expect(empty?.potentiallyUnresolved).toBe(true)
    expect(absent?.potentiallyUnresolved).toBe(true)
  })

  it('connects potential cycle witnesses through authored uses relationships', async () => {
    const graph = buildPlaygroundDependencyGraph(
      await analyze(
        '',
        `
          :root {
            --first: var(--second);
            --second: var(--first);
          }
        `,
      ),
    )

    const uses = graph.edges.filter(({ kind }) => kind === 'uses')
    const dependencies = graph.edges.filter(
      ({ kind, potentialCycle }) => kind === 'depends-on' && potentialCycle,
    )

    expect(uses).toHaveLength(2)
    expect(dependencies).toHaveLength(2)

    const start = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-definition' && label === '--first',
    )

    expect(start).toBeDefined()

    const firstUse = uses.find(({ source }) => source === start?.id)
    const firstDependency = dependencies.find(({ source }) => source === firstUse?.target)

    const secondUse = uses.find(({ source }) => source === firstDependency?.target)

    const secondDependency = dependencies.find(({ source }) => source === secondUse?.target)

    expect(firstUse).toBeDefined()
    expect(firstDependency).toBeDefined()
    expect(secondUse).toBeDefined()
    expect(secondDependency).toBeDefined()

    expect(firstDependency?.target).not.toBe(start?.id)
    expect(secondDependency?.target).toBe(start?.id)
  })
})

describe('Playground class graph evidence', () => {
  it('preserves authored definition provenance and selector locations', async () => {
    const result = await analyze('<div class="button"></div>', '.button:hover { color: blue; }')

    const graph = buildPlaygroundDependencyGraph(result)
    const definition = result.findings.classes.definitions[0]

    expect(definition).toBeDefined()

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({
        kind: 'class-definition',
        label: '.button',
        provenance: { kind: 'authored' },
        location: definition?.location,
        selectorLocation: definition?.selectorLocation,
      }),
    )
  })

  it('preserves static reference certainty', async () => {
    const result = await analyze('<div class="button"></div>', '.button { color: blue; }')

    const graph = buildPlaygroundDependencyGraph(result)

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({
        kind: 'class-reference',
        label: '.button',
        referenceKind: 'static',
        location: result.findings.classes.references[0]?.location,
      }),
    )
  })

  it('preserves generated and unknown definition provenance', async () => {
    const result = await analyze('', '.generated { color: blue; } .unknown { color: red; }')

    const definitions = result.findings.classes.definitions.map((definition) => ({
      ...definition,
      provenance:
        definition.name === 'generated'
          ? {
              kind: 'generated' as const,
              generator: 'test-adapter',
              originalLocations: [definition.location],
            }
          : { kind: 'unknown' as const },
    }))

    const graph = buildPlaygroundDependencyGraph({
      ...result,
      findings: {
        ...result.findings,
        classes: {
          ...result.findings.classes,
          definitions,
        },
      },
    })

    expect(definitions).toHaveLength(2)

    for (const definition of definitions) {
      expect(graph.nodes).toContainEqual(
        expect.objectContaining({
          kind: 'class-definition',
          label: `.${definition.name}`,
          provenance: definition.provenance,
          selectorLocation: definition.selectorLocation,
        }),
      )
    }
  })

  it('preserves possible references and their component locations', async () => {
    const result = await analyze('<div class="button"></div>', '.button { color: blue; }')

    const original = result.findings.classes.references[0]

    if (!original || original.kind === 'unresolved') {
      throw new Error('Expected a named class reference')
    }

    const reference = {
      ...original,
      kind: 'possible' as const,
      component: original.location,
    }

    const graph = buildPlaygroundDependencyGraph({
      ...result,
      findings: {
        ...result.findings,
        classes: {
          ...result.findings.classes,
          references: [reference],
          relationships: [],
        },
      },
    })

    const node = graph.nodes.find(({ kind }) => kind === 'class-reference')

    const symbol = graph.nodes.find(({ kind }) => kind === 'class')

    expect(node).toEqual(
      expect.objectContaining({
        label: '.button',
        referenceKind: 'possible',
        componentLocation: original.location,
      }),
    )

    expect(symbol).toBeDefined()

    expect(graph.edges).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        source: node?.id,
        target: symbol?.id,
      }),
    )
  })

  it('keeps unresolved expressions navigable without inventing class symbols', async () => {
    const result = await analyze('<div class="className"></div>', '')

    const original = result.findings.classes.references[0]

    if (!original) {
      throw new Error('Expected a source reference')
    }

    const graph = buildPlaygroundDependencyGraph({
      ...result,
      findings: {
        ...result.findings,
        classes: {
          ...result.findings.classes,
          references: [
            {
              kind: 'unresolved',
              expression: 'className',
              location: original.location,
              component: original.location,
            },
          ],
          relationships: [],
        },
      },
    })

    const reference = graph.nodes.find(({ kind }) => kind === 'class-reference')

    const document = graph.nodes.find(
      ({ kind, label }) => kind === 'document' && label === 'index.html',
    )

    expect(reference).toEqual(
      expect.objectContaining({
        label: 'className',
        referenceKind: 'unresolved',
        location: original.location,
        componentLocation: original.location,
      }),
    )

    expect(document).toBeDefined()
    expect(graph.nodes.filter(({ kind }) => kind === 'class')).toHaveLength(0)

    expect(graph.edges).toEqual([
      expect.objectContaining({
        kind: 'contains',
        source: document?.id,
        target: reference?.id,
      }),
    ])
  })
})

describe('Playground graph optional source evidence', () => {
  it('preserves unresolved class expressions without component ownership', async () => {
    const result = await analyze('<div class="className"></div>', '')
    const original = result.findings.classes.references[0]

    if (!original) {
      throw new Error('Expected a source reference')
    }

    const graph = buildPlaygroundDependencyGraph({
      ...result,
      findings: {
        ...result.findings,
        classes: {
          ...result.findings.classes,
          references: [
            {
              kind: 'unresolved',
              expression: 'className',
              location: original.location,
            },
          ],
          relationships: [],
        },
      },
    })

    const reference = graph.nodes.find(({ kind }) => kind === 'class-reference')

    const document = graph.nodes.find(
      ({ kind, label }) => kind === 'document' && label === 'index.html',
    )

    expect(reference).toMatchObject({
      label: 'className',
      referenceKind: 'unresolved',
      location: original.location,
    })

    expect(reference).not.toHaveProperty('componentLocation')
    expect(document).toBeDefined()

    expect(graph.nodes.filter(({ kind }) => kind === 'class')).toEqual([])

    expect(graph.nodes.filter(({ kind }) => kind === 'component')).toEqual([])

    expect(graph.edges).toEqual([
      expect.objectContaining({
        kind: 'contains',
        source: document?.id,
        target: reference?.id,
      }),
    ])
  })
})
