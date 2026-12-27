import { describe, expect, it } from 'vitest'
import { createClassIndex } from '../../packages/core/src/index.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { analyzeFixtureProject, vueFixture } from './helpers/fixture-project.js'

describe('Vue fixture', () => {
  it('analyzes all supported fixture documents successfully', async () => {
    const index = await analyzeFixtureProject(vueFixture)

    expect(index.size).toBe(4)
    expect(index.list().map(({ document }) => document)).toEqual(vueFixture.documents)
    expect(index.list().map(({ adapterId }) => adapterId)).toEqual(['css', 'vue', 'vue', 'vue'])
    expect(index.list().map(({ result }) => result.status)).toEqual([
      'complete',
      'complete',
      'complete',
      'complete',
    ])
    expect(index.list().flatMap(({ result }) => result.diagnostics)).toEqual([])
  })

  it('preserves static and possible class references and original source locations', async () => {
    const index = await analyzeFixtureProject(vueFixture)

    const references = index
      .list()
      .flatMap((analysis) => (analysis.kind === 'framework' ? analysis.result.classReferences : []))

    expect(references).toMatchObject([
      { kind: 'static', name: 'dashboard' },
      { kind: 'static', name: 'dashboard-title' },
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'surface' },
      { kind: 'possible', name: 'card-active' },
      { kind: 'static', name: 'card-title' },
      { kind: 'static', name: 'badge' },
      { kind: 'possible', name: 'badge-active' },
      { kind: 'possible', name: 'badge-inactive' },
    ])

    expect(references.map(({ location }) => readFixtureLocation(vueFixture, location))).toEqual([
      'dashboard',
      'dashboard-title',
      'card',
      'surface',
      'card-active',
      'card-title',
      'badge',
      'badge-active',
      'badge-inactive',
    ])
  })

  it('preserves authored component markup through core indexing', async () => {
    const index = await analyzeFixtureProject(vueFixture)

    const app = index.list().find(({ document }) => document.uri.endsWith('/App.vue'))

    if (app?.kind !== 'framework') {
      throw new Error('Expected the root Vue component analysis')
    }

    expect(app.result.elements).toMatchObject([
      {
        origin: 'authored',
        tagName: 'main',
        children: [
          { tagName: 'h1' },
          {
            tagName: 'status-card',
            dynamicAttributes: [{ kind: 'expression', name: 'active', expression: 'true' }],
          },
          {
            tagName: 'status-card',
            dynamicAttributes: [{ kind: 'expression', name: 'active', expression: 'false' }],
          },
        ],
      },
    ])
  })

  it('preserves component declarations, references and ownership through core indexing', async () => {
    const index = await analyzeFixtureProject(vueFixture)
    const names: string[] = []

    for (const analysis of index.list()) {
      if (analysis.kind !== 'framework') {
        continue
      }

      const { result, document } = analysis
      const owner = result.componentDeclarations?.[0]?.location

      expect(result.componentDeclarations).toHaveLength(1)

      if (!owner) {
        throw new Error('Expected a Vue component declaration')
      }

      expect(owner.uri).toBe(document.uri)
      expect(readFixtureLocation(vueFixture, owner)).toBe(document.content)
      expect(result.componentDeclarations?.[0]).not.toHaveProperty('name')

      for (const reference of result.componentReferences ?? []) {
        names.push(reference.name)

        expect(reference.component).toEqual(owner)
        expect(readFixtureLocation(vueFixture, reference.nameLocation)).toBe(reference.name)
        expect(reference.evidence.kind).toBe('source')
      }

      for (const finding of [
        ...result.classReferences,
        ...(result.elements ?? []),
        ...result.styleBlocks,
        ...(result.externalStyleReferences ?? []),
      ]) {
        expect(finding.component).toEqual(owner)
      }
    }

    expect(names).toEqual(['status-card', 'status-card', 'status-badge'])
  })

  it('preserves embedded stylesheet languages and component scopes', async () => {
    const index = await analyzeFixtureProject(vueFixture)

    const blocks = index
      .list()
      .flatMap((analysis) => (analysis.kind === 'framework' ? analysis.result.styleBlocks : []))

    expect(blocks.map(({ languageId }) => languageId)).toEqual(['css', 'css', 'scss'])

    expect(
      blocks.map(({ location }) => readFixtureLocation(vueFixture, location).trimStart()),
    ).toEqual([
      expect.stringMatching(/^\.dashboard \{/),
      expect.stringMatching(/^\.card \{/),
      expect.stringMatching(/^\.badge \{/),
    ])

    for (const block of blocks) {
      expect(block.scopes).toHaveLength(1)

      const scope = block.scopes[0]

      if (scope?.kind !== 'component') {
        throw new Error('Expected a component scope')
      }

      const document = vueFixture.documents.find(({ uri }) => uri === block.location.uri)

      expect(block.component).toEqual(scope.owner)
      expect(scope.owner.uri).toBe(block.location.uri)
      expect(readFixtureLocation(vueFixture, scope.owner)).toBe(document?.content)
    }
  })

  it('preserves unresolved external stylesheet references', async () => {
    const index = await analyzeFixtureProject(vueFixture)

    const references = index
      .list()
      .flatMap((analysis) =>
        analysis.kind === 'framework' ? (analysis.result.externalStyleReferences ?? []) : [],
      )

    expect(references).toMatchObject([
      {
        specifier: './styles/theme.css',
        scopes: [{ kind: 'global' }],
      },
      {
        specifier: '../styles/tokens.scss',
        languageId: 'scss',
        scopes: [{ kind: 'global' }],
      },
    ])

    expect(references[0]).not.toHaveProperty('languageId')

    expect(
      references.map(({ specifierLocation }) => readFixtureLocation(vueFixture, specifierLocation)),
    ).toEqual(['./styles/theme.css', '../styles/tokens.scss'])

    expect(Object.isFrozen(references[0])).toBe(true)
    expect(Object.isFrozen(references[1]?.specifierLocation)).toBe(true)
  })

  it('connects Vue class references with standalone CSS definitions', async () => {
    const index = await analyzeFixtureProject(vueFixture)
    const classes = createClassIndex()

    for (const analysis of index.list()) {
      classes.register({
        documentUri: analysis.document.uri,
        classDefinitions: analysis.kind === 'styling' ? analysis.result.classDefinitions : [],
        classReferences: analysis.kind === 'framework' ? analysis.result.classReferences : [],
      })
    }

    expect(classes.findReferences('card-active')).toMatchObject([
      { kind: 'possible', name: 'card-active' },
    ])
    expect(classes.findReferences('badge-active')).toMatchObject([
      { kind: 'possible', name: 'badge-active' },
    ])
    expect(classes.findReferences('badge-inactive')).toMatchObject([
      { kind: 'possible', name: 'badge-inactive' },
    ])

    const definitions = classes.findDefinitions('surface')
    const references = classes.findReferences('surface')

    expect(definitions).toHaveLength(1)
    expect(references).toHaveLength(1)

    const [definition] = definitions
    const [reference] = references

    if (!definition || !reference) {
      throw new Error('Expected a shared class definition and reference')
    }

    expect(definition.location.uri).toMatch(/\/styles\/theme\.css$/)
    expect(reference.location.uri).toMatch(/\/components\/StatusCard\.vue$/)
    expect(readFixtureLocation(vueFixture, definition.location)).toBe('.surface')
    expect(readFixtureLocation(vueFixture, reference.location)).toBe('surface')

    expect(classes.findRelationshipsForReference(reference)).toMatchObject([
      {
        definition,
        reference,
        evidence: { kind: 'source' },
      },
    ])
  })
})
