import { describe, expect, it } from 'vitest'
import { analyzeSvelteStyleBoundaries } from '../../packages/adapter-svelte/src/index.js'
import {
  createClassIndex,
  findPotentialBoundaryRelationships,
} from '../../packages/core/src/index.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, svelteFixture } from './helpers/fixture-project.js'

async function analyzeBoundaries() {
  const { analyzer } = createFixtureProjectAnalyzer(svelteFixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  const result = update.result
  const boundaries = result.embeddedStyles.flatMap(
    ({ block, result }) => analyzeSvelteStyleBoundaries(result.rules, block.scopes).boundaries,
  )

  const classes = createClassIndex()

  for (const document of svelteFixture.documents) {
    classes.register({
      documentUri: document.uri,
      classDefinitions: result.findings.classes.definitions.filter(
        ({ location }) => location.uri === document.uri,
      ),
      classReferences: result.findings.classes.references.filter(
        ({ location }) => location.uri === document.uri,
      ),
    })
  }

  return {
    boundaries,
    classes,
    relationships: findPotentialBoundaryRelationships(classes, boundaries),
  }
}

describe('Svelte global style integration', () => {
  it('discovers authored global selector boundaries', async () => {
    const { boundaries } = await analyzeBoundaries()

    expect(boundaries).toHaveLength(2)

    expect(boundaries.map(({ kind }) => kind)).toEqual(['global', 'global'])

    for (const boundary of boundaries) {
      expect(boundary.framework).toBe('svelte')
      expect(boundary.evidence.kind).toBe('inferred')
    }
  })

  it('preserves original selector locations', async () => {
    const { boundaries } = await analyzeBoundaries()

    expect(
      boundaries.map(({ selectorLocation }) =>
        readFixtureLocation(svelteFixture, selectorLocation),
      ),
    ).toEqual(['.dashboard :global(.card-title)', ':global(.surface)'])
  })

  it('preserves original boundary syntax locations', async () => {
    const { boundaries } = await analyzeBoundaries()

    expect(boundaries.map(({ location }) => readFixtureLocation(svelteFixture, location))).toEqual([
      ':global(.card-title)',
      ':global(.surface)',
    ])
  })

  it('preserves original boundary argument locations', async () => {
    const { boundaries } = await analyzeBoundaries()

    expect(
      boundaries.map(({ argumentLocation }) => {
        if (!argumentLocation) {
          throw new Error('Expected a boundary argument location')
        }

        return readFixtureLocation(svelteFixture, argumentLocation)
      }),
    ).toEqual(['.card-title', '.surface'])
  })

  it('preserves the declaring component owner', async () => {
    const { boundaries } = await analyzeBoundaries()
    const app = svelteFixture.documents.find(({ uri }) => uri.endsWith('/App.svelte'))

    expect(app).toBeDefined()

    for (const boundary of boundaries) {
      expect(boundary.owner.uri).toBe(app?.uri)
      expect(readFixtureLocation(svelteFixture, boundary.owner)).toBe(app?.content)
    }
  })

  it('discovers potential cross-component styling relationships', async () => {
    const { relationships } = await analyzeBoundaries()

    expect(
      relationships.map(({ boundary, reference, evidence }) => ({
        kind: boundary.kind,
        name: reference.name,
        owner: reference.component?.uri.split('/').at(-1),
        evidence: evidence.kind,
      })),
    ).toEqual([
      {
        kind: 'global',
        name: 'card-title',
        owner: 'StatusCard.svelte',
        evidence: 'inferred',
      },
      {
        kind: 'global',
        name: 'surface',
        owner: 'StatusCard.svelte',
        evidence: 'inferred',
      },
    ])
  })

  it('preserves original locations in boundary relationships', async () => {
    const { relationships } = await analyzeBoundaries()

    expect(relationships).toHaveLength(2)

    for (const { definition, reference } of relationships) {
      expect(readFixtureLocation(svelteFixture, definition.location)).toBe(`.${definition.name}`)

      expect(readFixtureLocation(svelteFixture, reference.location)).toBe(reference.name)
    }
  })

  it('preserves ordinary class relationships alongside global boundaries', async () => {
    const { classes, relationships } = await analyzeBoundaries()
    const references = classes.findReferences('dashboard')

    expect(references).toHaveLength(1)

    const reference = references[0]

    if (!reference) {
      throw new Error('Expected a dashboard class reference')
    }

    expect(classes.findRelationshipsForReference(reference)).toHaveLength(2)

    expect(relationships.some(({ definition }) => definition.name === 'dashboard')).toBe(false)
  })
})

describe('Svelte stylesheet analysis boundaries', () => {
  async function analyzeSource(content: string) {
    const project = {
      name: 'svelte-boundary',
      documents: [
        {
          uri: 'file:///tests/fixtures/projects/svelte-boundary/App.svelte',
          languageId: 'svelte',
          content,
        },
      ],
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    return { project, result: update.result }
  }

  it('reports unsupported embedded stylesheet languages explicitly', async () => {
    const { project, result } = await analyzeSource(`
<div class="card">Status</div>

<style lang="scss">
  $accent: red;
  .card { color: $accent; }
</style>
`)

    expect(result.embeddedStyles).toHaveLength(1)

    const embedded = result.embeddedStyles[0]

    if (!embedded) {
      throw new Error('Expected embedded stylesheet analysis')
    }

    expect(embedded.block.languageId).toBe('scss')
    expect(embedded.adapterId).toBeNull()
    expect(embedded.result.status).toBe('failed')

    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'core-unsupported-embedded-language',
        }),
      ]),
    )

    expect(readFixtureLocation(project, embedded.block.location)).toContain('$accent: red;')

    expect(result.findings.classes.references).toMatchObject([{ kind: 'static', name: 'card' }])
  })

  it('interprets implicit nested selectors within global blocks', async () => {
    const { project, result } = await analyzeSource(`
<div class="theme">Status</div>

<style>
  :global {
    .theme { color: red; }
  }
</style>
`)

    const embedded = result.embeddedStyles[0]

    if (!embedded) {
      throw new Error('Expected embedded stylesheet analysis')
    }

    expect(embedded.result.status).toBe('complete')
    expect(embedded.result.diagnostics).toEqual([])

    const { boundaries } = analyzeSvelteStyleBoundaries(
      embedded.result.rules,
      embedded.block.scopes,
    )

    expect(boundaries).toHaveLength(2)

    expect(
      boundaries.map(({ selectorLocation }) => readFixtureLocation(project, selectorLocation)),
    ).toEqual([':global', '.theme'])

    expect(embedded.result.classDefinitions).toMatchObject([{ name: 'theme' }])

    expect(
      boundaries.map(({ argumentLocation }) =>
        argumentLocation ? readFixtureLocation(project, argumentLocation) : undefined,
      ),
    ).toEqual([undefined, '.theme'])

    for (const boundary of boundaries) {
      expect(boundary.kind).toBe('global')
      expect(readFixtureLocation(project, boundary.location)).toBe(':global')
      expect(readFixtureLocation(project, boundary.owner)).toBe(project.documents[0]?.content)
    }
  })

  it('interprets discoverable explicit nested selectors within global blocks', async () => {
    const { project, result } = await analyzeSource(`
<div class="theme">Status</div>

<style>
  :global {
    & .theme { color: red; }
  }
</style>
`)

    const embedded = result.embeddedStyles[0]

    if (!embedded) {
      throw new Error('Expected embedded stylesheet analysis')
    }

    const { boundaries } = analyzeSvelteStyleBoundaries(
      embedded.result.rules,
      embedded.block.scopes,
    )

    expect(boundaries).toHaveLength(2)

    expect(
      boundaries.map(({ selectorLocation }) => readFixtureLocation(project, selectorLocation)),
    ).toEqual([':global', '& .theme'])

    expect(boundaries.map(({ location }) => readFixtureLocation(project, location))).toEqual([
      ':global',
      ':global',
    ])

    expect(embedded.result.classDefinitions).toMatchObject([{ name: 'theme' }])
  })
})
